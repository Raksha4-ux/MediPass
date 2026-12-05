const pool = require('../db/pool');
const QRCode = require('qrcode');

// Load the profile and all patient-owned records.
async function getProfile(req, res) {
  try {
    const [profiles] = await pool.execute(
      'SELECT user_id, medipass_id, blood_group, dob, emergency_contact_name, emergency_contact_phone, created_at FROM patient_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );

    if (profiles.length === 0) {
      return res.status(404).json({ message: 'Patient profile not found.' });
    }

    const [[allergies], [conditions], [medications]] = await Promise.all([
      pool.execute(
        'SELECT id, patient_id, name, created_at FROM allergies WHERE patient_id = ? ORDER BY created_at DESC',
        [req.user.id]
      ),
      pool.execute(
        'SELECT id, patient_id, name, created_at FROM conditions WHERE patient_id = ? ORDER BY created_at DESC',
        [req.user.id]
      ),
      pool.execute(
        'SELECT id, patient_id, name, created_at FROM current_medications WHERE patient_id = ? ORDER BY created_at DESC',
        [req.user.id]
      ),
    ]);

    return res.status(200).json({
      profile: profiles[0],
      allergies,
      conditions,
      medications,
    });
  } catch (error) {
    console.error('Unable to fetch patient profile:', error);
    return res.status(500).json({ message: 'Unable to fetch patient profile.' });
  }
}

// Update only the supported patient profile fields supplied in the request.
async function updateProfile(req, res) {
  const allowedFields = [
    'blood_group',
    'dob',
    'emergency_contact_name',
    'emergency_contact_phone',
  ];
  const fields = allowedFields.filter((field) => Object.hasOwn(req.body || {}, field));

  if (fields.length === 0) {
    return res.status(400).json({ message: 'At least one profile field is required.' });
  }

  if (fields.some((field) => req.body[field] !== null && typeof req.body[field] !== 'string')) {
    return res.status(400).json({ message: 'Profile fields must be strings or null.' });
  }

  try {
    const [profiles] = await pool.execute(
      'SELECT user_id FROM patient_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );

    if (profiles.length === 0) {
      return res.status(404).json({ message: 'Patient profile not found.' });
    }

    const assignments = fields.map((field) => `${field} = ?`).join(', ');
    const values = fields.map((field) => req.body[field]);
    await pool.execute(
      `UPDATE patient_profiles SET ${assignments} WHERE user_id = ?`,
      [...values, req.user.id]
    );

    const [updatedProfiles] = await pool.execute(
      'SELECT user_id, medipass_id, blood_group, dob, emergency_contact_name, emergency_contact_phone, created_at FROM patient_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );

    return res.status(200).json({ profile: updatedProfiles[0] });
  } catch (error) {
    console.error('Unable to update patient profile:', error);
    return res.status(500).json({ message: 'Unable to update patient profile.' });
  }
}

// Create a patient record in the selected table using fixed table names.
function createItemHandler(table) {
  return async (req, res) => {
    const name = req.body && req.body.name;

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'A non-empty name is required.' });
    }

    try {
      const [result] = await pool.execute(
        `INSERT INTO ${table} (patient_id, name) VALUES (?, ?)`,
        [req.user.id, name.trim()]
      );
      const [items] = await pool.execute(
        `SELECT id, patient_id, name, created_at FROM ${table} WHERE id = ? LIMIT 1`,
        [result.insertId]
      );

      return res.status(201).json(items[0]);
    } catch (error) {
      console.error(`Unable to add patient ${table}:`, error);
      return res.status(500).json({ message: `Unable to add ${table}.` });
    }
  };
}

// Encode only the patient's MediPass ID in the PNG QR code.
async function getQrCode(req, res) {
  try {
    const [profiles] = await pool.execute(
      'SELECT medipass_id FROM patient_profiles WHERE user_id = ? LIMIT 1',
      [req.user.id]
    );

    if (profiles.length === 0) {
      return res.status(404).json({ message: 'Patient profile not found.' });
    }

    const dataUrl = await QRCode.toDataURL(profiles[0].medipass_id, { type: 'image/png' });
    return res.status(200).json({ qr_code: dataUrl });
  } catch (error) {
    console.error('Unable to generate patient QR code:', error);
    return res.status(500).json({ message: 'Unable to generate QR code.' });
  }
}

module.exports = {
  getProfile,
  updateProfile,
  addAllergy: createItemHandler('allergies'),
  addCondition: createItemHandler('conditions'),
  addMedication: createItemHandler('current_medications'),
  getQrCode,
};