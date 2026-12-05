const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');

const REGISTERABLE_ROLES = new Set(['patient', 'doctor']);
const SALT_ROUNDS = 10;

// Create a patient or doctor account after validating and hashing the password.
async function register(req, res) {
  const { name, email, password, role } = req.body || {};

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof email !== 'string' ||
    !email.trim() ||
    typeof password !== 'string' ||
    typeof role !== 'string'
  ) {
    return res.status(400).json({ message: 'Name, email, password, and role are required.' });
  }

  if (!REGISTERABLE_ROLES.has(role)) {
    return res.status(400).json({ message: 'Role must be patient or doctor.' });
  }

  if (password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const [result] = await pool.execute(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name.trim(), email.trim(), passwordHash, role]
    );

    return res.status(201).json({
      id: result.insertId,
      name: name.trim(),
      email: email.trim(),
      role,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'An account with that email already exists.' });
    }

    console.error('Registration failed:', error);
    return res.status(500).json({ message: 'Unable to register account.' });
  }
}

// Verify credentials and issue a one-day JWT containing the user's id and role.
async function login(req, res) {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  if (!process.env.JWT_SECRET) {
    console.error('Login failed: JWT_SECRET is not configured.');
    return res.status(500).json({ message: 'Authentication is not configured.' });
  }

  try {
    const [users] = await pool.execute(
      'SELECT id, password_hash, role FROM users WHERE email = ? LIMIT 1',
      [email.trim()]
    );
    const user = users[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    return res.status(200).json({ token });
  } catch (error) {
    console.error('Login failed:', error);
    return res.status(500).json({ message: 'Unable to log in.' });
  }
}

module.exports = { register, login };