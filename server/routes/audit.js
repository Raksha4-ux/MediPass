const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const auditController = require('../controllers/auditController');

const router = express.Router();

// Audit history is only available to its patient owner.
router.get('/my', authenticate, requireRole('patient'), auditController.getMyAuditLogs);

module.exports = router;