const pool = require('../db/pool');

const MEDIPASS_ID_PATTERN = /^MP-[A-Z0-9]{8}$/;

// Require an active approved grant for this doctor and target patient.
async function checkAccess(req, res, next) {
  const medipassId = req.params.medipass_id || (req.body && req.body.medipass_id);

  if (typeof medipassId !== 'string' || !MEDIPASS_ID_PATTERN.test(medipassId)) {
    return res.status(400).json({ message: 'A valid MediPass ID is required.' });
  }

  try {
    const [patients] = await pool.execute(
      "SELECT u.id FROM patient_profiles pp JOIN users u ON u.id = pp.user_id WHERE pp.medipass_id = ? AND u.role = 'patient' AND EXISTS (SELECT 1 FROM access_grants ag WHERE ag.patient_id = u.id AND ag.doctor_id = ? AND ag.status = 'approved' AND (ag.expires_at IS NULL OR ag.expires_at > CURRENT_TIMESTAMP)) LIMIT 1",
      [medipassId, req.user.id]
    );

    if (patients.length === 0) {
      return res.status(403).json({ message: 'Active patient consent is required.' });
    }

    req.patientId = patients[0].id;
    return next();
  } catch (error) {
    console.error('Unable to verify patient access:', error);
    return res.status(500).json({ message: 'Unable to verify patient access.' });
  }
}

module.exports = checkAccess;