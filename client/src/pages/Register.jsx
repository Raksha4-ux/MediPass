import { useState } from 'react';
import { ArrowRight, Stethoscope, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { api, getApiError } from '../api';

const roles = [
  { value: 'patient', label: 'Patient', detail: 'Manage your health record', Icon: UserRound },
  { value: 'doctor', label: 'Doctor', detail: 'Support your patients', Icon: Stethoscope },
];

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'patient' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/register', form);
      navigate('/login', { replace: true, state: { registered: true, email: form.email } });
    } catch (requestError) {
      setError(requestError.response ? getApiError(requestError) : 'Unable to reach MediPass. Check that the server is running.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout mode="register">
      <div className="form-heading register-heading">
        <p className="form-step">GET STARTED</p>
        <h2>Your care,<br /><span>all in one place.</span></h2>
        <p className="form-subtitle">Create your secure MediPass account.</p>
      </div>
      <form className="auth-form register-form" onSubmit={handleSubmit}>
        {error && <div className="form-error" role="alert">{error}</div>}
        <label className="field-label" htmlFor="name">Full name</label>
        <input id="name" className="form-input" type="text" autoComplete="name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" />
        <label className="field-label" htmlFor="email">Email address</label>
        <input id="email" className="form-input" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" />
        <label className="field-label" htmlFor="password">Password <span className="label-hint">8 characters minimum</span></label>
        <input id="password" className="form-input" type="password" autoComplete="new-password" minLength={8} required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Create a password" />
        <fieldset className="role-fieldset">
          <legend className="field-label">I am a…</legend>
          <div className="role-options">
            {roles.map(({ value, label, detail, Icon }) => (
              <label className={`role-option ${form.role === value ? 'selected' : ''}`} key={value}>
                <input type="radio" name="role" value={value} checked={form.role === value} onChange={() => setForm({ ...form, role: value })} />
                <span className="role-icon"><Icon size={17} /></span>
                <span className="role-copy"><strong>{label}</strong><small>{detail}</small></span>
                <span className="role-radio" />
              </label>
            ))}
          </div>
        </fieldset>
        <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} <ArrowRight size={17} /></button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Sign in <ArrowRight size={14} /></Link></p>
    </AuthLayout>
  );
}