require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const meRoutes = require('./routes/me');
const patientRoutes = require('./routes/patient');
const recordsRoutes = require('./routes/records');
const accessRoutes = require('./routes/access');
const auditRoutes = require('./routes/audit');
const emergencyRoutes = require('./routes/emergency');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use('/auth', authRoutes);
app.use('/me', meRoutes);
app.use('/patient', patientRoutes);
app.use('/records', recordsRoutes);
app.use('/access', accessRoutes);
app.use('/audit', auditRoutes);
app.use('/emergency', emergencyRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(process.env.PORT, () =>
  console.log(`Server running on port ${process.env.PORT}`)
);