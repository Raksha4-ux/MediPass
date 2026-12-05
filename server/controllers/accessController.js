const pool = require('../db/pool');
const logAudit = require('../utils/audit');

const MEDIPASS_ID_PATTERN = /^MP-[A-Z0-9]{8}$/;
const MAX_GRANT_DURATION_HOURS = 87600;
const GRANT_ID_PATTERN = /^[1-9][0-9]*$/;

function hasValidGrantId(id) {
  return typeof id === 'string' && GRANT_ID_PATTERN.test(id) && Number.isSafeInteger(Number(id));
}

// Create one pending request unless this doctor already has active access.
async function requestAccess(req, res) {
  const { medipass_id: medipassId } = req.body || {};

  if (typeof medipassId !== 'string' || !MEDIPASS_ID_PATTERN.test(medipassId)) {
    return res.status(400).json({ message: 'A valid MediPass ID is required.' });
  }

  let connection;
  let transactionStarted = false;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    // Lock the patient row so simultaneous requests cannot both pass the duplicate check.
    const [patients] = await connection.execute(
      'SELECT u.id FROM patient_profiles pp JOIN users u ON u.id = pp.user_id WHERE pp.medipass_id = ? AND u.role = ? FOR UPDATE',
      [medipassId, 'patient']
    );

    if (patients.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(404).json({ message: 'Patient not found.' });
    }

    const patientId = patients[0].id;
    const [existingGrants] = await connection.execute(
      "SELECT id FROM access_grants WHERE patient_id = ? AND doctor_id = ? AND (status = 'pending' OR (status = 'approved' AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP))) LIMIT 1 FOR UPDATE",
      [patientId, req.user.id]
    );

    if (existingGrants.length > 0) {
      await connection.rollback();
      transactionStarted = false;
      return res.status(409).json({ message: 'A pending request or active grant already exists.' });
    }

    const [result] = await connection.execute(
      'INSERT INTO access_grants (patient_id, doctor_id, status) VALUES (?, ?, ?)',
      [patientId, req.user.id, 'pending']
    );
    await connection.commit();
    transactionStarted = false;

    await logAudit({
      actorId: req.user.id,
      patientId,
      action: 'REQUEST_ACCESS',
      resource: `access_grant:${result.insertId}`,
      ip: req.ip,
    });

    return res.status(201).json({
      id: result.insertId,
      patient_id: patientId,
      doctor_id: req.user.id,
      status: 'pending',
    });
  } catch (error) {
    if (transactionStarted && connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Access request rollback failed:', rollbackError);
      }
    }

    console.error('Unable to request patient access:', error);
    return res.status(500).json({ message: 'Unable to request patient access.' });
  } finally {
    if (connection) connection.release();
  }
}

// List requests awaiting the logged-in patient's decision.
async function getPendingRequests(req, res) {
  try {
    const [grants] = await pool.execute(
      "SELECT ag.id, ag.patient_id, ag.doctor_id, ag.status, ag.requested_at, ag.created_at, doctor.name AS doctor_name FROM access_grants ag JOIN users doctor ON doctor.id = ag.doctor_id WHERE ag.patient_id = ? AND ag.status = 'pending' ORDER BY ag.requested_at DESC, ag.id DESC",
      [req.user.id]
    );

    return res.status(200).json(grants);
  } catch (error) {
    console.error('Unable to fetch pending access requests:', error);
    return res.status(500).json({ message: 'Unable to fetch access requests.' });
  }
}

// Approve or deny an owned pending request.
async function respondToRequest(req, res) {
  const { action, duration_hours: durationHours } = req.body || {};

  if (!hasValidGrantId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid access request ID.' });
  }

  if (action !== 'approve' && action !== 'deny') {
    return res.status(400).json({ message: "Action must be 'approve' or 'deny'." });
  }

  if (
    action === 'approve' &&
    (!Number.isInteger(durationHours) || durationHours < 1 || durationHours > MAX_GRANT_DURATION_HOURS)
  ) {
    return res.status(400).json({ message: `duration_hours must be an integer from 1 to ${MAX_GRANT_DURATION_HOURS}.` });
  }

  try {
    const [grants] = await pool.execute(
      'SELECT id, status FROM access_grants WHERE id = ? AND patient_id = ? LIMIT 1',
      [req.params.id, req.user.id]
    );

    if (grants.length === 0) {
      return res.status(404).json({ message: 'Access request not found.' });
    }

    if (grants[0].status !== 'pending') {
      return res.status(409).json({ message: 'Access request has already been answered.' });
    }

    const status = action === 'approve' ? 'approved' : 'denied';
    const updateSql = action === 'approve'
      ? "UPDATE access_grants SET status = ?, responded_at = CURRENT_TIMESTAMP, expires_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? HOUR) WHERE id = ? AND patient_id = ? AND status = 'pending'"
      : "UPDATE access_grants SET status = ?, responded_at = CURRENT_TIMESTAMP, expires_at = NULL WHERE id = ? AND patient_id = ? AND status = 'pending'";
    const updateValues = action === 'approve'
      ? [status, durationHours, req.params.id, req.user.id]
      : [status, req.params.id, req.user.id];
    const [result] = await pool.execute(updateSql, updateValues);

    if (result.affectedRows === 0) {
      return res.status(409).json({ message: 'Access request has already been answered.' });
    }

    await logAudit({
      actorId: req.user.id,
      patientId: req.user.id,
      action: action === 'approve' ? 'APPROVE_ACCESS' : 'DENY_ACCESS',
      resource: `access_grant:${req.params.id}`,
      ip: req.ip,
    });

    const [updatedGrants] = await pool.execute(
      'SELECT id, patient_id, doctor_id, status, requested_at, responded_at, expires_at, created_at FROM access_grants WHERE id = ? AND patient_id = ? LIMIT 1',
      [req.params.id, req.user.id]
    );

    return res.status(200).json(updatedGrants[0]);
  } catch (error) {
    console.error('Unable to respond to access request:', error);
    return res.status(500).json({ message: 'Unable to respond to access request.' });
  }
}

// Revoke an approved grant owned by the logged-in patient.
async function revokeGrant(req, res) {
  if (!hasValidGrantId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid access grant ID.' });
  }

  try {
    const [result] = await pool.execute(
      "UPDATE access_grants SET status = 'revoked', responded_at = CURRENT_TIMESTAMP WHERE id = ? AND patient_id = ? AND status = 'approved'",
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      const [grants] = await pool.execute(
        'SELECT id FROM access_grants WHERE id = ? AND patient_id = ? LIMIT 1',
        [req.params.id, req.user.id]
      );
      if (grants.length === 0) {
        return res.status(404).json({ message: 'Access grant not found.' });
      }
      return res.status(409).json({ message: 'Only an approved grant can be revoked.' });
    }

    await logAudit({
      actorId: req.user.id,
      patientId: req.user.id,
      action: 'REVOKE_ACCESS',
      resource: `access_grant:${req.params.id}`,
      ip: req.ip,
    });

    const [grants] = await pool.execute(
      'SELECT id, patient_id, doctor_id, status, requested_at, responded_at, expires_at, created_at FROM access_grants WHERE id = ? AND patient_id = ? LIMIT 1',
      [req.params.id, req.user.id]
    );

    return res.status(200).json(grants[0]);
  } catch (error) {
    console.error('Unable to revoke access grant:', error);
    return res.status(500).json({ message: 'Unable to revoke access grant.' });
  }
}

// List all grants belonging to the logged-in patient.
async function getMyGrants(req, res) {
  try {
    const [grants] = await pool.execute(
      'SELECT ag.id, ag.patient_id, ag.doctor_id, ag.status, ag.requested_at, ag.responded_at, ag.expires_at, ag.created_at, doctor.name AS doctor_name FROM access_grants ag JOIN users doctor ON doctor.id = ag.doctor_id WHERE ag.patient_id = ? ORDER BY ag.created_at DESC, ag.id DESC',
      [req.user.id]
    );

    return res.status(200).json(grants);
  } catch (error) {
    console.error('Unable to fetch access grants:', error);
    return res.status(500).json({ message: 'Unable to fetch access grants.' });
  }
}

module.exports = {
  requestAccess,
  getPendingRequests,
  respondToRequest,
  revokeGrant,
  getMyGrants,
};