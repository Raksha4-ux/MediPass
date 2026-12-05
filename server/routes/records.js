const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const recordsController = require('../controllers/recordsController');

const router = express.Router();

// Authenticate all records requests before applying endpoint-specific roles.
router.use(authenticate);
router.post('/', requireRole('doctor'), recordsController.createRecord);
router.get('/my', requireRole('patient'), recordsController.getMyRecords);
router.get('/patient/:medipass_id', requireRole('doctor'), recordsController.getPatientRecords);

module.exports = router;