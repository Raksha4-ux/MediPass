const bcrypt = require('bcryptjs');
const pool = require('./pool');

// Create responder accounts from trusted command-line administration only.
async function createResponder() {
  const [name, email, password] = process.argv.slice(2);

  if (!name || !name.trim() || !email || !email.trim() || !password || password.length < 8) {
    console.error('Usage: node db/createResponder.js <name> <email> <password-at-least-8-chars>');
    process.exitCode = 1;
    return;
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name.trim(), email.trim(), passwordHash, 'responder']
    );
    console.log(`Responder created with user ID ${result.insertId}.`);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      console.error('A user with that email already exists.');
    } else {
      console.error('Unable to create responder:', error.message);
    }
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

createResponder();