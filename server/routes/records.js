const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const checkAccess = require('../middleware/checkAccess');
const recordsController = require('../controllers/recordsController');

const router = express.Router();

// Authenticate all records requests before applying endpoint-specific roles.
router.use(authenticate);
router.post('/', requireRole('doctor'), checkAccess, recordsController.createRecord);
router.get('/my', requireRole('patient'), recordsController.getMyRecords);
router.get('/patient/:medipass_id', requireRole('doctor'), checkAccess, recordsController.getPatientRecords);

module.exports = router;