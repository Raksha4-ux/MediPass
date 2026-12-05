const pool = require('../db/pool');
const logAudit = require('../utils/audit');

const MEDIPASS_ID_PATTERN = /^MP-[A-Z0-9]{8}$/;

// Grant a responder 30-minute break-glass access to critical patient data.
async function grantEmergencyAccess(req, res) {
  const { medipass_id: medipassId, reason } = req.body || {};

  if (typeof medipassId !== 'string' || !MEDIPASS_ID_PATTERN.test(medipassId)) {
    return res.status(400).json({ message: 'A valid MediPass ID is required.' });
  }

  if (typeof reason !== 'string' || reason.trim().length < 10) {
    return res.status(400).json({ message: 'Reason must be at least 10 characters long.' });
  }

  try {
    const [profiles] = await pool.execute(
      "SELECT u.id, u.name, pp.blood_group, pp.emergency_contact_name, pp.emergency_contact_phone FROM patient_profiles pp JOIN users u ON u.id = pp.user_id WHERE pp.medipass_id = ? AND u.role = 'patient' LIMIT 1",
      [medipassId]
    );

    if (profiles.length === 0) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    const patient = profiles[0];
    const [[allergies], [conditions], [medications]] = await Promise.all([
      pool.execute('SELECT name FROM allergies WHERE patient_id = ? ORDER BY name', [patient.id]),
      pool.execute('SELECT name FROM conditions WHERE patient_id = ? ORDER BY name', [patient.id]),
      pool.execute('SELECT name FROM current_medications WHERE patient_id = ? ORDER BY name', [patient.id]),
    ]);

    await pool.execute(
      'INSERT INTO emergency_access_logs (responder_id, patient_id, reason, expires_at, ip_address) VALUES (?, ?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 MINUTE), ?)',
      [req.user.id, patient.id, reason.trim(), req.ip || null]
    );

    await logAudit({
      actorId: req.user.id,
      patientId: patient.id,
      action: 'EMERGENCY_ACCESS',
      resource: `emergency_access:${patient.id}`,
      ip: req.ip,
    });

    return res.status(200).json({
      name: patient.name,
      blood_group: patient.blood_group,
      allergies: allergies.map((item) => item.name),
      conditions: conditions.map((item) => item.name),
      current_medications: medications.map((item) => item.name),
      emergency_contact: {
        name: patient.emergency_contact_name,
        phone: patient.emergency_contact_phone,
      },
    });
  } catch (error) {
    console.error('Unable to grant emergency access:', error);
    return res.status(500).json({ message: 'Unable to access emergency information.' });
  }
}

// Show the logged-in patient's emergency access history.
async function getEmergencyNotifications(req, res) {
  try {
    const [events] = await pool.execute(
      'SELECT e.id, responder.name AS responder_name, e.reason, e.started_at, e.expires_at FROM emergency_access_logs e JOIN users responder ON responder.id = e.responder_id WHERE e.patient_id = ? ORDER BY e.started_at DESC, e.id DESC',
      [req.user.id]
    );

    return res.status(200).json(events);
  } catch (error) {
    console.error('Unable to fetch emergency notifications:', error);
    return res.status(500).json({ message: 'Unable to fetch emergency notifications.' });
  }
}

module.exports = { grantEmergencyAccess, getEmergencyNotifications };