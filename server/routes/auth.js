const express = require('express');
const { register, login } = require('../controllers/authController');

const router = express.Router();

// Keep authentication endpoints grouped under /auth.
router.post('/register', register);
router.post('/login', login);

module.exports = router;