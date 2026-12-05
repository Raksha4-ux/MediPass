const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const patientController = require('../controllers/patientController');

const router = express.Router();

// Require patient credentials for every endpoint in this router.
router.use(authenticate, requireRole('patient'));

router.get('/profile', patientController.getProfile);
router.put('/profile', patientController.updateProfile);
router.post('/allergies', patientController.addAllergy);
router.post('/conditions', patientController.addCondition);
router.post('/medications', patientController.addMedication);
router.get('/qr', patientController.getQrCode);

module.exports = router;