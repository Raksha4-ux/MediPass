import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, AlertTriangle, Check, Clock3, HeartPulse, LoaderCircle,
  LogOut, Phone, Search, ShieldAlert, ShieldCheck, UserRound,
} from 'lucide-react';
import Brand from '../components/Brand';
import { api, getApiError } from '../api';
import { useAuth } from '../context/AuthContext';

const MEDIPASS_ID_PATTERN = /^MP-[A-Z0-9]{8}$/;

function CriticalList({ title, items, tone }) {
  const values = Array.isArray(items) ? items : [];
  return (
    <section className="critical-data-panel">
      <div className={`critical-data-icon ${tone}`}><span>{title.charAt(0)}</span></div>
      <div className="critical-data-copy">
        <h3>{title}</h3>
        {values.length > 0
          ? <ul>{values.map((item, index) => <li key={`${item}-${index}`}>{typeof item === 'string' ? item : item.name}</li>)}</ul>
          : <p className="critical-none">None recorded</p>}
      </div>
    </section>
  );
}

function ResponderDashboard() {
  const { user, logout } = useAuth();
  const [medipassId, setMedipassId] = useState('');
  const [reason, setReason] = useState('');
  const [patient, setPatient] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const resultBannerRef = useRef(null);

  useEffect(() => {
    if (patient) {
      resultBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [patient]);

  async function requestEmergencyAccess(event) {
    event.preventDefault();
    setError('');
    setPatient(null);

    const id = medipassId.trim().toUpperCase();
    const trimmedReason = reason.trim();
    if (!MEDIPASS_ID_PATTERN.test(id)) {
      setError('Enter a valid MediPass ID in the format MP-XXXXXXXX.');
      return;
    }
    if (trimmedReason.length < 10) {
      setError('Enter an emergency reason with at least 10 characters.');
      return;
    }

    setMedipassId(id);
    setBusy(true);
    try {
      const { data } = await api.post('/emergency/access', {
        medipass_id: id,
        reason: trimmedReason,
      });
      setPatient(data);
    } catch (requestError) {
      if (requestError.response?.status === 404) {
        setError('No patient was found with that MediPass ID. Check the ID and try again.');
      } else if (requestError.response?.status === 403) {
        setError('Emergency access is restricted to authorized responders.');
      } else if (requestError.response?.status === 400) {
        setError(getApiError(requestError));
      } else {
        setError(getApiError(requestError));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="responder-app">
      <header className="patient-topbar">
        <Brand compact />
        <div className="patient-top-actions">
          <span className="role-badge responder-badge"><span />Emergency response</span>
          <span className="patient-account"><span className="patient-avatar responder-avatar">{(user?.name || 'R').charAt(0).toUpperCase()}</span><span>{user?.name || 'Responder account'}</span></span>
          <button className="logout-button" onClick={logout} title="Sign out"><LogOut size={17} /><span>Sign out</span></button>
        </div>
      </header>

      <div className="responder-content">
        <div className="doctor-welcome"><span className="welcome-dot responder-dot" /> SECURE WORKSPACE <span>/</span> RESPONDER</div>
        <section className="responder-hero">
          <div className="responder-hero-copy">
            <span className="responder-hero-icon"><ShieldAlert size={20} /></span>
            <p className="responder-kicker">BREAK-GLASS ACCESS</p>
            <h1>Critical details,<br /><em>when every moment counts.</em></h1>
            <p className="responder-hero-subtitle">Use only when an emergency requires immediate access to essential patient information.</p>
          </div>
          <div className="responder-hero-mark" aria-hidden="true"><div /><HeartPulse size={38} /></div>
        </section>

        <div className="responder-workspace">
          <section className="responder-panel emergency-form-panel">
            <div className="responder-panel-heading">
              <span className="responder-panel-icon"><Search size={17} /></span>
              <div><h2>Emergency access</h2><p>Identify the patient and document why access is needed.</p></div>
            </div>
            <form className="emergency-access-form" onSubmit={requestEmergencyAccess}>
              <label htmlFor="responder-medipass-id">MediPass ID</label>
              <div className="responder-id-wrap"><UserRound size={16} /><input id="responder-medipass-id" value={medipassId} onChange={(event) => setMedipassId(event.target.value.toUpperCase())} placeholder="MP-XXXXXXXX" autoComplete="off" required /></div>
              <label htmlFor="emergency-reason">Reason for access <span>At least 10 characters</span></label>
              <textarea id="emergency-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Describe the emergency requiring access…" rows={4} minLength={10} required />
              <div className="reason-count"><span>{reason.trim().length} characters</span><span>Required for audit</span></div>
              {error && <div className="responder-error" role="alert"><AlertCircle size={17} /><span>{error}</span></div>}
              <button className="emergency-submit" type="submit" disabled={busy || !medipassId.trim() || reason.trim().length < 10}>
                {busy ? <LoaderCircle className="spin" size={17} /> : <ShieldAlert size={17} />}
                {busy ? 'Verifying emergency access…' : 'Emergency access'}
              </button>
            </form>
            <div className="duration-note"><Clock3 size={16} /><span><strong>Time-limited access</strong><small>Emergency access expires after 30 minutes.</small></span></div>
          </section>

          <aside className="responder-safety-panel">
            <span className="safety-icon"><AlertTriangle size={19} /></span>
            <p className="safety-eyebrow">EMERGENCY USE ONLY</p>
            <h2>Every access is recorded.</h2>
            <p>The patient will be notified when their critical information is accessed.</p>
            <div className="safety-rule"><ShieldCheck size={15} /><span>Access is logged with your identity, reason, and time.</span></div>
          </aside>
        </div>

        {patient && <section className="emergency-result" aria-live="polite">
          <div className="emergency-success-banner" ref={resultBannerRef}><span><Check size={17} /></span><div><strong>Emergency access logged. The patient will be notified.</strong><small><Clock3 size={13} /> Access is time-limited to 30 minutes.</small></div></div>
          <div className="critical-patient-heading"><div><p>CRITICAL PATIENT INFORMATION</p><h2>{patient.name || 'Patient'}</h2></div><span className="blood-group-chip">{patient.blood_group || 'Blood group not recorded'}</span></div>
          <div className="critical-data-grid">
            <CriticalList title="Allergies" items={patient.allergies} tone="allergy-tone" />
            <CriticalList title="Conditions" items={patient.conditions} tone="condition-tone" />
            <CriticalList title="Current medications" items={patient.current_medications} tone="medication-tone" />
            <section className="critical-data-panel emergency-contact-panel">
              <div className="critical-data-icon contact-tone"><Phone size={16} /></div>
              <div className="critical-data-copy"><h3>Emergency contact</h3>{patient.emergency_contact?.name || patient.emergency_contact?.phone ? <><strong>{patient.emergency_contact.name || 'Contact name not recorded'}</strong><a href={patient.emergency_contact.phone ? `tel:${patient.emergency_contact.phone}` : undefined}>{patient.emergency_contact.phone || 'Phone not recorded'}</a></> : <p className="critical-none">None recorded</p>}</div>
            </section>
          </div>
        </section>}

        <footer className="dashboard-footer"><span>MEDIPASS</span><span><ShieldCheck size={14} /> Break-glass access is audited</span></footer>
      </div>
    </main>
  );
}

export default ResponderDashboard;