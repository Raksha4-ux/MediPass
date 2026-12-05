const pool = require('../db/pool');

const RECORD_TYPES = new Set(['diagnosis', 'prescription', 'note', 'lab_report']);
const MEDIPASS_ID_PATTERN = /^MP-[A-Z0-9]{8}$/;

// Create a record for the patient identified by their MediPass ID.
async function createRecord(req, res) {
  const { medipass_id: medipassId, type, title, content } = req.body || {};

  if (
    typeof medipassId !== 'string' ||
    !MEDIPASS_ID_PATTERN.test(medipassId) ||
    typeof type !== 'string' ||
    !RECORD_TYPES.has(type) ||
    typeof title !== 'string' ||
    !title.trim() ||
    typeof content !== 'string' ||
    !content.trim()
  ) {
    return res.status(400).json({ message: 'Valid MediPass ID, type, title, and content are required.' });
  }

  try {
    const [patients] = await pool.execute(
      'SELECT u.id FROM patient_profiles pp JOIN users u ON u.id = pp.user_id WHERE pp.medipass_id = ? AND u.role = ? LIMIT 1',
      [medipassId, 'patient']
    );

    if (patients.length === 0) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    const [result] = await pool.execute(
      'INSERT INTO medical_records (patient_id, doctor_id, type, title, content) VALUES (?, ?, ?, ?, ?)',
      [patients[0].id, req.user.id, type, title.trim(), content.trim()]
    );

    return res.status(201).json({
      id: result.insertId,
      patient_id: patients[0].id,
      doctor_id: req.user.id,
      type,
      title: title.trim(),
      content: content.trim(),
    });
  } catch (error) {
    console.error('Unable to create medical record:', error);
    return res.status(500).json({ message: 'Unable to create medical record.' });
  }
}

// Fetch the logged-in patient's records, optionally filtering by type.
async function getMyRecords(req, res) {
  const { type } = req.query;

  if (type !== undefined && (typeof type !== 'string' || !RECORD_TYPES.has(type))) {
    return res.status(400).json({ message: 'Invalid record type.' });
  }

  try {
    const typeFilter = type === undefined ? '' : ' AND mr.type = ?';
    const values = type === undefined ? [req.user.id] : [req.user.id, type];
    const [records] = await pool.execute(
      `SELECT mr.id, mr.patient_id, mr.doctor_id, mr.type, mr.title, mr.content, mr.created_at, doctor.name AS doctor_name FROM medical_records mr JOIN users doctor ON doctor.id = mr.doctor_id WHERE mr.patient_id = ?${typeFilter} ORDER BY mr.created_at DESC, mr.id DESC`,
      values
    );

    return res.status(200).json(records);
  } catch (error) {
    console.error('Unable to fetch patient medical records:', error);
    return res.status(500).json({ message: 'Unable to fetch medical records.' });
  }
}

// Fetch records for a patient selected by a doctor using their MediPass ID.
async function getPatientRecords(req, res) {
  const { medipass_id: medipassId } = req.params;

  if (!MEDIPASS_ID_PATTERN.test(medipassId)) {
    return res.status(400).json({ message: 'Invalid MediPass ID.' });
  }

  try {
    const [patients] = await pool.execute(
      'SELECT u.id FROM patient_profiles pp JOIN users u ON u.id = pp.user_id WHERE pp.medipass_id = ? AND u.role = ? LIMIT 1',
      [medipassId, 'patient']
    );

    if (patients.length === 0) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    const [records] = await pool.execute(
      'SELECT mr.id, mr.patient_id, mr.doctor_id, mr.type, mr.title, mr.content, mr.created_at, doctor.name AS doctor_name FROM medical_records mr JOIN users doctor ON doctor.id = mr.doctor_id WHERE mr.patient_id = ? ORDER BY mr.created_at DESC, mr.id DESC',
      [patients[0].id]
    );

    return res.status(200).json(records);
  } catch (error) {
    console.error('Unable to fetch patient medical records:', error);
    return res.status(500).json({ message: 'Unable to fetch medical records.' });
  }
}

module.exports = { createRecord, getMyRecords, getPatientRecords };