import { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../api';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(form);
      navigate(location.state?.from || `/${user.role}`, { replace: true });
    } catch (requestError) {
      setError(requestError.response ? getApiError(requestError) : requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout mode="login">
      <div className="form-heading">
        <p className="form-step">WELCOME BACK</p>
        <h2>Sign in to<br />your <span>care space.</span></h2>
        <p className="form-subtitle">Your health details are right where you left them.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="form-error" role="alert">{error}</div>}
        <label className="field-label" htmlFor="email">Email address</label>
        <input id="email" className="form-input" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" />
        <div className="field-row"><label className="field-label" htmlFor="password">Password</label><a href="#password" className="field-quiet" onClick={(event) => event.preventDefault()}>Forgot password?</a></div>
        <div className="password-wrap">
          <input id="password" className="form-input" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Enter your password" />
          <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} /></button>
      </form>
      <p className="auth-switch">New to MediPass? <Link to="/register">Create an account <ArrowRight size={14} /></Link></p>
    </AuthLayout>
  );
}