const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const emergencyController = require('../controllers/emergencyController');

const router = express.Router();

// Protect emergency access by role on each endpoint.
router.post('/access', authenticate, requireRole('responder'), emergencyController.grantEmergencyAccess);
router.get('/notifications', authenticate, requireRole('patient'), emergencyController.getEmergencyNotifications);

module.exports = router;