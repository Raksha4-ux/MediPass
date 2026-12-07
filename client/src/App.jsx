import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import Dashboard from './pages/Dashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import Login from './pages/Login';
import PatientDashboard from './pages/PatientDashboard';
import Register from './pages/Register';
import ResponderDashboard from './pages/ResponderDashboard';

function HomeRedirect() {
  const { token, user } = useAuth();
  return <Navigate to={token && user ? `/${user.role}` : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute allowedRole="patient" />}><Route path="/patient" element={<PatientDashboard />} /></Route>
      <Route element={<ProtectedRoute allowedRole="doctor" />}><Route path="/doctor" element={<DoctorDashboard />} /></Route>
      <Route element={<ProtectedRoute allowedRole="responder" />}><Route path="/responder" element={<ResponderDashboard />} /></Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}