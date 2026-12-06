import { useState } from 'react';
import {
  AlertCircle, ArrowRight, CalendarDays, Check, ClipboardPlus, FileHeart,
  LoaderCircle, LogOut, Plus, Search, ShieldCheck, UserRound,
} from 'lucide-react';
import Brand from '../components/Brand';
import { api, getApiError } from '../api';
import { useAuth } from '../context/AuthContext';

const recordTypes = [
  ['diagnosis', 'Diagnosis'],
  ['prescription', 'Prescription'],
  ['note', 'Note'],
  ['lab_report', 'Lab report'],
];

const consentMessage = 'Access not granted. Request access first, or wait for the patient to approve.';

function formatDate(value) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function DoctorDashboard() {
  const { user, logout } = useAuth();
  const [medipassId, setMedipassId] = useState('');
  const [patientId, setPatientId] = useState('');
  const [records, setRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordsError, setRecordsError] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestMessage, setRequestMessage] = useState(null);
  const [recordBusy, setRecordBusy] = useState(false);
  const [recordMessage, setRecordMessage] = useState(null);
  const [recordForm, setRecordForm] = useState({ type: 'diagnosis', title: '', content: '' });

  async function openPatient(event) {
    event.preventDefault();
    const id = medipassId.trim().toUpperCase();
    if (!id) return;
    setMedipassId(id);
    setPatientId(id);
    setRecords([]);
    setRecordsError('');
    setRequestMessage(null);
    setLoadingRecords(true);
    try {
      const { data } = await api.get(`/records/patient/${encodeURIComponent(id)}`);
      setRecords(data);
    } catch (error) {
      setRecordsError(error.response?.status === 403 ? consentMessage : getApiError(error));
    } finally {
      setLoadingRecords(false);
    }
  }

  async function requestPatientAccess() {
    const id = medipassId.trim().toUpperCase();
    if (!id) {
      setRequestMessage({ type: 'error', text: 'Enter a MediPass ID to request access.' });
      return;
    }
    setMedipassId(id);
    setRequestBusy(true);
    setRequestMessage(null);
    try {
      await api.post('/access/request', { medipass_id: id });
      setRequestMessage({ type: 'success', text: 'Access request sent. The patient can approve it from their portal.' });
    } catch (error) {
      const text = error.response?.status === 409
        ? 'A pending request or active grant already exists for this patient.'
        : getApiError(error);
      setRequestMessage({ type: 'error', text });
    } finally {
      setRequestBusy(false);
    }
  }

  async function submitRecord(event) {
    event.preventDefault();
    setRecordBusy(true);
    setRecordMessage(null);
    try {
      await api.post('/records', { medipass_id: patientId, ...recordForm });
      setRecordForm({ type: 'diagnosis', title: '', content: '' });
      setRecordMessage({ type: 'success', text: 'Record added.' });
      await loadRecords(patientId);
    } catch (error) {
      setRecordMessage({
        type: 'error',
        text: error.response?.status === 403 ? consentMessage : getApiError(error),
      });
    } finally {
      setRecordBusy(false);
    }
  }

  async function loadRecords(id) {
    setLoadingRecords(true);
    setRecordsError('');
    try {
      const { data } = await api.get(`/records/patient/${encodeURIComponent(id)}`);
      setRecords(data);
    } catch (error) {
      setRecordsError(error.response?.status === 403 ? consentMessage : getApiError(error));
    } finally {
      setLoadingRecords(false);
    }
  }

  return (
    <main className="doctor-app">
      <header className="patient-topbar">
        <Brand compact />
        <div className="patient-top-actions">
          <span className="role-badge"><span />Care team workspace</span>
          <span className="patient-account"><span className="patient-avatar">{(user?.name || 'D').charAt(0).toUpperCase()}</span><span>{user?.name || 'Doctor account'}</span></span>
          <button className="logout-button" onClick={logout} title="Sign out"><LogOut size={17} /><span>Sign out</span></button>
        </div>
      </header>
      <div className="doctor-content">
        <div className="doctor-welcome"><span className="welcome-dot" /> SECURE WORKSPACE <span>/</span> DOCTOR</div>
        <section className="doctor-hero">
          <div className="doctor-hero-copy"><span className="doctor-hero-icon"><ClipboardPlus size={20} /></span><p className="doctor-kicker">CARE TEAM WORKSPACE</p><h1>Care starts<br /><em>with context.</em></h1><p className="doctor-hero-subtitle">Find a patient, request consent, and build a clearer picture of their care.</p></div>
          <div className="doctor-hero-mark" aria-hidden="true"><div /><FileHeart size={38} /></div>
        </section>

        <div className="doctor-workspace-grid">
          <section className="doctor-panel find-panel">
            <div className="doctor-panel-heading"><span className="doctor-panel-icon"><Search size={17} /></span><div><h2>Find patient</h2><p>Enter a MediPass ID to request access or open their record.</p></div></div>
            <form className="patient-lookup-form" onSubmit={openPatient}>
              <label htmlFor="medipass-id">MediPass ID</label>
              <div className="lookup-row"><input id="medipass-id" value={medipassId} onChange={(event) => setMedipassId(event.target.value.toUpperCase())} placeholder="MP-XXXXXXXX" autoComplete="off" /><button className="open-patient-button" type="submit" disabled={!medipassId.trim() || loadingRecords}><span>Open patient</span><ArrowRight size={16} /></button></div>
            </form>
            <div className="request-access-row"><span><ShieldCheck size={16} /> Request patient consent</span><button className="request-access-button" type="button" onClick={requestPatientAccess} disabled={!medipassId.trim() || requestBusy}>{requestBusy ? <LoaderCircle className="spin" size={15} /> : <Plus size={15} />}{requestBusy ? 'Sending…' : 'Request access'}</button></div>
            {requestMessage && <div className={`doctor-feedback ${requestMessage.type}`} role="status">{requestMessage.type === 'success' ? <Check size={15} /> : <AlertCircle size={15} />}<span>{requestMessage.text}</span></div>}
          </section>

          <aside className="doctor-panel my-patients-panel">
            <div className="doctor-panel-heading"><span className="doctor-panel-icon muted"><UserRound size={17} /></span><div><h2>My patients</h2><p>Patients you have looked up</p></div></div>
            <div className="my-patients-empty"><span className="empty-people"><UserRound size={18} /></span><strong>No saved patient list</strong><p>There is no endpoint yet to list your grants. Open a patient by entering their MediPass ID.</p></div>
          </aside>
        </div>

        {patientId && <section className="doctor-patient-view">
          <div className="patient-view-heading"><div><p className="patient-eyebrow">PATIENT VIEW</p><h2><span className="patient-id-mark"><UserRound size={17} /></span>{patientId}</h2></div><span className="consent-note"><ShieldCheck size={15} /> Consent required</span></div>
          {recordsError ? <div className={`patient-error doctor-access-error ${recordsError === consentMessage ? 'consent-denied' : ''}`} role="alert"><AlertCircle size={18} /><div><strong>{recordsError === consentMessage ? 'Patient access is not available' : 'Could not load patient records'}</strong><span>{recordsError}</span></div>{recordsError !== consentMessage && <button type="button" onClick={() => loadRecords(patientId)} aria-label="Retry loading records"><ArrowRight size={15} /></button>}</div> : loadingRecords ? <div className="patient-state"><LoaderCircle className="spin" size={19} /> Loading patient records…</div> : <div className="doctor-record-layout">
            <section className="doctor-panel records-panel"><div className="records-panel-heading"><div><span className="doctor-panel-icon"><FileHeart size={17} /></span><div><h2>Medical records</h2><p>{records.length} {records.length === 1 ? 'record' : 'records'} · newest first</p></div></div><button className="record-refresh" type="button" onClick={() => loadRecords(patientId)} title="Refresh records" disabled={loadingRecords}><CalendarDays size={15} /></button></div>
              {records.length === 0 ? <div className="doctor-record-empty">No medical records to show.</div> : <div className="doctor-record-list">{records.map((record) => <article className="doctor-record-item" key={record.id}><div className="doctor-record-meta"><span className={`record-type type-${record.type}`}>{recordTypes.find(([value]) => value === record.type)?.[1] || record.type}</span><time>{formatDate(record.created_at)}</time></div><h3>{record.title}</h3><p className="doctor-record-content">{record.content}</p><small>Added by {record.doctor_name || 'care team'}</small></article>)}</div>}
            </section>
            <section className="doctor-panel add-record-panel"><div className="doctor-panel-heading"><span className="doctor-panel-icon warm"><Plus size={17} /></span><div><h2>Add record</h2><p>Add a note to this patient’s timeline.</p></div></div>
              {recordMessage && <div className={`doctor-feedback ${recordMessage.type}`} role="status">{recordMessage.type === 'success' ? <Check size={15} /> : <AlertCircle size={15} />}<span>{recordMessage.text}</span></div>}
              <form className="doctor-record-form" onSubmit={submitRecord}>
                <label>Record type<select value={recordForm.type} onChange={(event) => setRecordForm({ ...recordForm, type: event.target.value })}>{recordTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                <label>Title<input required maxLength={255} value={recordForm.title} onChange={(event) => setRecordForm({ ...recordForm, title: event.target.value })} placeholder="e.g. Follow-up assessment" /></label>
                <label>Details<textarea required rows={5} value={recordForm.content} onChange={(event) => setRecordForm({ ...recordForm, content: event.target.value })} placeholder="Add relevant clinical details…" /></label>
                <button className="submit-record-button" type="submit" disabled={recordBusy || loadingRecords}>{recordBusy ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />}{recordBusy ? 'Adding record…' : 'Add to timeline'}</button>
              </form>
            </section>
          </div>}
        </section>}
        <footer className="dashboard-footer"><span>MEDIPASS</span><span><ShieldCheck size={14} /> Patient consent controls record access</span></footer>
      </div>
    </main>
  );
}

export default DoctorDashboard;
