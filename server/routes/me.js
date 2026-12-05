const express = require('express');
const pool = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Return the authenticated user's public profile fields.
router.get('/', authenticate, async (req, res) => {
  try {
    const [users] = await pool.execute(
      'SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.status(200).json(users[0]);
  } catch (error) {
    console.error('Unable to fetch current user:', error);
    return res.status(500).json({ message: 'Unable to fetch current user.' });
  }
});

module.exports = router;