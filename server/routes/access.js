const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const accessController = require('../controllers/accessController');

const router = express.Router();

// Authenticate all consent routes before checking the required role.
router.use(authenticate);
router.post('/request', requireRole('doctor'), accessController.requestAccess);
router.get('/pending', requireRole('patient'), accessController.getPendingRequests);
router.put('/:id/respond', requireRole('patient'), accessController.respondToRequest);
router.put('/:id/revoke', requireRole('patient'), accessController.revokeGrant);
router.get('/my-grants', requireRole('patient'), accessController.getMyGrants);

module.exports = router;