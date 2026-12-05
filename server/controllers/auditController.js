const pool = require('../db/pool');

// Return the patient's recent audit history, capped at 200 entries.
async function getMyAuditLogs(req, res) {
  const rawLimit = req.query.limit;
  let limit = 50;

  if (rawLimit !== undefined) {
    if (typeof rawLimit !== 'string' || !/^[1-9][0-9]*$/.test(rawLimit)) {
      return res.status(400).json({ message: 'limit must be an integer from 1 to 200.' });
    }
    limit = Math.min(Number(rawLimit), 200);
  }

  try {
    const [entries] = await pool.execute(
      'SELECT al.id, al.actor_id, actor.name AS actor_name, actor.role AS actor_role, al.patient_id, al.action, al.resource, al.ip_address, al.created_at FROM audit_logs al JOIN users actor ON actor.id = al.actor_id WHERE al.patient_id = ? ORDER BY al.created_at DESC, al.id DESC LIMIT ?',
      [req.user.id, limit]
    );

    return res.status(200).json(entries);
  } catch (error) {
    console.error('Unable to fetch audit logs:', error);
    return res.status(500).json({ message: 'Unable to fetch audit logs.' });
  }
}

module.exports = { getMyAuditLogs };