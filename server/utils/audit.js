const pool = require('../db/pool');

// Persist an audit event without allowing logging failures to affect the request.
async function logAudit(entry = {}) {
  try {
    const { actorId, patientId, action, resource, ip } = entry || {};
    await pool.execute(
      'INSERT INTO audit_logs (actor_id, patient_id, action, resource, ip_address) VALUES (?, ?, ?, ?, ?)',
      [actorId, patientId, action, resource, ip || null]
    );
  } catch (error) {
    console.error('Unable to write audit log:', error);
  }
}

module.exports = logAudit;