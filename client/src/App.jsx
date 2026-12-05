import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Register from './pages/Register';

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
      <Route element={<ProtectedRoute allowedRole="patient" />}><Route path="/patient" element={<Dashboard role="patient" />} /></Route>
      <Route element={<ProtectedRoute allowedRole="doctor" />}><Route path="/doctor" element={<Dashboard role="doctor" />} /></Route>
      <Route element={<ProtectedRoute allowedRole="responder" />}><Route path="/responder" element={<Dashboard role="responder" />} /></Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}