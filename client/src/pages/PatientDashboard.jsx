import { useEffect, useState } from 'react';
import {
  Activity, AlertCircle, CalendarDays, Check, ChevronDown, Clock3, FileHeart,
  HeartPulse, LoaderCircle, LogOut, Plus, QrCode, RefreshCw, ShieldCheck,
  UserRound, X,
} from 'lucide-react';
import Brand from '../components/Brand';
import { api, getApiError } from '../api';
import { useAuth } from '../context/AuthContext';

const sections = [
  { id: 'profile', label: 'Profile', Icon: UserRound },
  { id: 'timeline', label: 'Timeline', Icon: FileHeart },
  { id: 'access', label: 'Access requests', Icon: ShieldCheck },
  { id: 'activity', label: 'Activity', Icon: Activity },
];

const recordTypes = [
  ['diagnosis', 'Diagnosis'],
  ['prescription', 'Prescription'],
  ['note', 'Note'],
  ['lab_report', 'Lab report'],
];

const dateOptions = { year: 'numeric', month: 'short', day: 'numeric' };
const dateTimeOptions = { ...dateOptions, hour: 'numeric', minute: '2-digit' };

function formatDate(value, withTime = false) {
  if (!value) return 'Not provided';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, withTime ? dateTimeOptions : dateOptions);
}

function LoadingState() {
  return <div className="patient-state"><LoaderCircle className="spin" size={19} /> Loading your information…</div>;
}

function ErrorState({ message, onRetry }) {
  return <div className="patient-error" role="alert"><AlertCircle size={17} /><span>{message}</span><button type="button" onClick={onRetry} aria-label="Retry"><RefreshCw size={15} /></button></div>;
}

function EmptyState({ children }) {
  return <div className="patient-empty">{children}</div>;
}

function PatientDashboard() {
  const { user, logout } = useAuth();
  const [activeSection, setActiveSection] = useState('profile');
  const [loading, setLoading] = useState({});
  const [errors, setErrors] = useState({});
  const [refresh, setRefresh] = useState(0);
  const [profile, setProfile] = useState(null);
  const [medicalLists, setMedicalLists] = useState({ allergies: [], conditions: [], medications: [] });
  const [qrCode, setQrCode] = useState('');
  const [records, setRecords] = useState([]);
  const [recordType, setRecordType] = useState('');
  const [pending, setPending] = useState([]);
  const [grants, setGrants] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [emergencyEvents, setEmergencyEvents] = useState([]);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({});
  const [newItems, setNewItems] = useState({ allergies: '', conditions: '', medications: '' });
  const [durationHours, setDurationHours] = useState({});
  const [busyAction, setBusyAction] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  useEffect(() => {
    let active = true;
    const section = activeSection;
    setLoading((current) => ({ ...current, [section]: true }));
    setErrors((current) => ({ ...current, [section]: '' }));

    async function load() {
      try {
        if (section === 'profile') {
          const [profileResult, qrResult] = await Promise.allSettled([
            api.get('/patient/profile'),
            api.get('/patient/qr'),
          ]);
          if (!active) return;
          if (profileResult.status === 'fulfilled') {
            setProfile(profileResult.value.data.profile);
            setProfileForm(profileResult.value.data.profile || {});
            setMedicalLists({
              allergies: profileResult.value.data.allergies || [],
              conditions: profileResult.value.data.conditions || [],
              medications: profileResult.value.data.medications || [],
            });
          }
          if (qrResult.status === 'fulfilled') setQrCode(qrResult.value.data.qr_code);
          if (profileResult.status === 'rejected') throw profileResult.reason;
          if (qrResult.status === 'rejected') setErrors((current) => ({ ...current, qr: getApiError(qrResult.reason) }));
        } else if (section === 'timeline') {
          const query = recordType ? `?type=${encodeURIComponent(recordType)}` : '';
          const { data } = await api.get(`/records/my${query}`);
          if (active) setRecords(data);
        } else if (section === 'access') {
          const [pendingResult, grantsResult] = await Promise.allSettled([
            api.get('/access/pending'),
            api.get('/access/my-grants'),
          ]);
          if (!active) return;
          if (pendingResult.status === 'fulfilled') setPending(pendingResult.value.data);
          if (grantsResult.status === 'fulfilled') setGrants(grantsResult.value.data);
          if (pendingResult.status === 'rejected') throw pendingResult.reason;
          if (grantsResult.status === 'rejected') throw grantsResult.reason;
        } else if (section === 'activity') {
          const [auditResult, emergencyResult] = await Promise.allSettled([
            api.get('/audit/my'),
            api.get('/emergency/notifications'),
          ]);
          if (!active) return;
          if (auditResult.status === 'fulfilled') setAuditLogs(auditResult.value.data);
          if (emergencyResult.status === 'fulfilled') setEmergencyEvents(emergencyResult.value.data);
          if (auditResult.status === 'rejected') throw auditResult.reason;
          if (emergencyResult.status === 'rejected') throw emergencyResult.reason;
        }
      } catch (error) {
        if (active) setErrors((current) => ({ ...current, [section]: getApiError(error) }));
      } finally {
        if (active) setLoading((current) => ({ ...current, [section]: false }));
      }
    }

    load();
    return () => { active = false; };
  }, [activeSection, refresh, recordType]);

  function reload() {
    setRefresh((current) => current + 1);
  }

  async function saveProfile(event) {
    event.preventDefault();
    setBusyAction('profile');
    setActionError('');
    setActionSuccess('');
    try {
      const { data } = await api.put('/patient/profile', {
        blood_group: profileForm.blood_group || null,
        dob: profileForm.dob || null,
        emergency_contact_name: profileForm.emergency_contact_name || null,
        emergency_contact_phone: profileForm.emergency_contact_phone || null,
      });
      setProfile(data.profile);
      setProfileForm(data.profile);
      setEditingProfile(false);
      setActionSuccess('Profile updated.');
    } catch (error) {
      setActionError(getApiError(error));
    } finally {
      setBusyAction('');
    }
  }

  async function addItem(event, category, endpoint) {
    event.preventDefault();
    const name = newItems[category].trim();
    if (!name) return;

    const alreadyExists = (medicalLists[category] || []).some(
      (item) => item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()
    );
    if (alreadyExists) {
      const itemLabel = { allergies: 'allergy', conditions: 'condition', medications: 'medication' }[category];
      setActionError(`That ${itemLabel} is already on your list.`);
      setActionSuccess('');
      return;
    }

    setBusyAction(category);
    setActionError('');
    setActionSuccess('');
    try {
      await api.post(`/patient/${endpoint}`, { name });
      setNewItems((current) => ({ ...current, [category]: '' }));
      setActionSuccess(`${category[0].toUpperCase()}${category.slice(1)} added.`);
      reload();
    } catch (error) {
      setActionError(getApiError(error));
    } finally {
      setBusyAction('');
    }
  }

  async function answerRequest(id, action) {
    setBusyAction(`${id}-${action}`);
    setActionError('');
    setActionSuccess('');
    try {
      const body = action === 'approve'
        ? { action, duration_hours: Number(durationHours[id] || 24) }
        : { action };
      await api.put(`/access/${id}/respond`, body);
      setActionSuccess(action === 'approve' ? 'Access approved.' : 'Request denied.');
      reload();
    } catch (error) {
      setActionError(getApiError(error));
    } finally {
      setBusyAction('');
    }
  }

  async function revokeGrant(id) {
    setBusyAction(`${id}-revoke`);
    setActionError('');
    setActionSuccess('');
    try {
      await api.put(`/access/${id}/revoke`);
      setActionSuccess('Access revoked.');
      reload();
    } catch (error) {
      setActionError(getApiError(error));
    } finally {
      setBusyAction('');
    }
  }

  const title = sections.find((section) => section.id === activeSection)?.label || 'Profile';

  return (
    <main className="patient-app">
      <header className="patient-topbar">
        <Brand compact />
        <div className="patient-top-actions">
          <span className="patient-account"><span className="patient-avatar">{(user?.name || 'P').charAt(0).toUpperCase()}</span><span>{user?.name || 'Patient account'}</span></span>
          <button className="logout-button" onClick={logout} title="Sign out"><LogOut size={17} /><span>Sign out</span></button>
        </div>
      </header>
      <div className="patient-layout">
        <aside className="patient-sidebar">
          <div className="patient-sidebar-heading">YOUR HEALTH</div>
          <nav className="patient-nav" aria-label="Patient dashboard sections">
            {sections.map(({ id, label, Icon }) => (
              <button key={id} type="button" className={`patient-nav-item ${activeSection === id ? 'active' : ''}`} onClick={() => { setActiveSection(id); setActionError(''); setActionSuccess(''); }}>
                <Icon size={17} /><span>{label}</span>{id === 'access' && pending.length > 0 && <span className="nav-count">{pending.length}</span>}
              </button>
            ))}
          </nav>
          <div className="sidebar-privacy"><ShieldCheck size={17} /><span><strong>Your record, your say</strong><small>Access is always in your control.</small></span></div>
        </aside>

        <section className="patient-main">
          <div className="patient-page-heading">
            <div><p className="patient-eyebrow">PATIENT PORTAL <span>/</span> {title.toUpperCase()}</p><h1>{title}</h1></div>
            <button type="button" className="patient-refresh" onClick={reload} title="Refresh section"><RefreshCw size={16} /><span>Refresh</span></button>
          </div>
          {(actionError || actionSuccess) && <div className={actionError ? 'patient-error action-message' : 'patient-success action-message'} role="status">{actionError || <Check size={16} />}{actionError ? null : actionSuccess}</div>}

          {activeSection === 'profile' && <ProfileSection
            profile={profile} qrCode={qrCode} qrError={errors.qr} loading={loading.profile} error={errors.profile}
            editing={editingProfile} setEditing={setEditingProfile} profileForm={profileForm} setProfileForm={setProfileForm}
            saveProfile={saveProfile} busyAction={busyAction} medicalLists={medicalLists} newItems={newItems} setNewItems={setNewItems} addItem={addItem} retry={reload}
          />}
          {activeSection === 'timeline' && <TimelineSection records={records} loading={loading.timeline} error={errors.timeline} type={recordType} setType={setRecordType} retry={reload} />}
          {activeSection === 'access' && <AccessSection pending={pending} grants={grants} loading={loading.access} error={errors.access} durationHours={durationHours} setDurationHours={setDurationHours} answerRequest={answerRequest} revokeGrant={revokeGrant} busyAction={busyAction} retry={reload} />}
          {activeSection === 'activity' && <ActivitySection auditLogs={auditLogs} emergencyEvents={emergencyEvents} loading={loading.activity} error={errors.activity} retry={reload} />}
        </section>
      </div>
    </main>
  );
}

function ProfileSection({ profile, qrCode, qrError, loading, error, editing, setEditing, profileForm, setProfileForm, saveProfile, busyAction, medicalLists, newItems, setNewItems, addItem, retry }) {
  if (loading && !profile) return <LoadingState />;
  if (error && !profile) return <ErrorState message={error} onRetry={retry} />;

  const lists = [
    { key: 'allergies', label: 'Allergies', endpoint: 'allergies', icon: 'A' },
    { key: 'conditions', label: 'Conditions', endpoint: 'conditions', icon: 'C' },
    { key: 'medications', label: 'Current medications', endpoint: 'medications', icon: 'M' },
  ];

  return (
    <div className="patient-section-content">
      {error && <ErrorState message={error} onRetry={retry} />}
      <div className="profile-top-grid">
        <article className="patient-panel profile-panel">
          <div className="panel-heading"><div><span className="panel-icon"><UserRound size={17} /></span><div><h2>Personal profile</h2><p>Your key details and emergency contact</p></div></div>{!editing && <button className="text-action" onClick={() => setEditing(true)}>Edit profile</button>}</div>
          {editing ? <form className="profile-edit-form" onSubmit={saveProfile}>
            <label>Blood group<input value={profileForm.blood_group || ''} onChange={(event) => setProfileForm({ ...profileForm, blood_group: event.target.value })} placeholder="e.g. O+" /></label>
            <label>Date of birth<input type="date" value={profileForm.dob ? String(profileForm.dob).slice(0, 10) : ''} onChange={(event) => setProfileForm({ ...profileForm, dob: event.target.value })} /></label>
            <label>Emergency contact name<input value={profileForm.emergency_contact_name || ''} onChange={(event) => setProfileForm({ ...profileForm, emergency_contact_name: event.target.value })} placeholder="Full name" /></label>
            <label>Emergency contact phone<input type="tel" value={profileForm.emergency_contact_phone || ''} onChange={(event) => setProfileForm({ ...profileForm, emergency_contact_phone: event.target.value })} placeholder="Phone number" /></label>
            <div className="form-actions"><button className="secondary-button" type="button" onClick={() => { setProfileForm(profile || {}); setEditing(false); }}>Cancel</button><button className="small-primary" type="submit" disabled={busyAction === 'profile'}>{busyAction === 'profile' ? 'Saving…' : 'Save changes'}</button></div>
          </form> : <div className="profile-details">
            <div className="detail-cell medipass-id-cell"><span>MediPass ID</span><strong>{profile?.medipass_id || 'Not available'}</strong></div>
            <div className="detail-cell"><span>Blood group</span><strong>{profile?.blood_group || 'Not provided'}</strong></div>
            <div className="detail-cell"><span>Date of birth</span><strong>{formatDate(profile?.dob)}</strong></div>
            <div className="detail-cell"><span>Emergency contact</span><strong>{profile?.emergency_contact_name || 'Not provided'}</strong><small>{profile?.emergency_contact_phone || ''}</small></div>
          </div>}
        </article>
        <article className="patient-panel qr-panel">
          <div className="panel-heading"><div><span className="panel-icon warm"><QrCode size={17} /></span><div><h2>Your MediPass QR</h2><p>Scan to identify your record</p></div></div></div>
          {qrCode ? <img className="patient-qr" src={qrCode} alt={`MediPass QR code for ${profile?.medipass_id || 'your profile'}`} /> : qrError ? <div className="qr-error"><AlertCircle size={16} /><span>{qrError}</span></div> : <div className="qr-placeholder"><LoaderCircle className="spin" size={20} /></div>}
          <span className="qr-caption">{profile?.medipass_id || 'MediPass ID unavailable'}</span>
        </article>
      </div>

      <div className="medical-list-grid">
        {lists.map(({ key, label, endpoint, icon }) => {
          const values = medicalLists[key] || [];
          return <article className="patient-panel medical-list-panel" key={key}>
            <div className="panel-heading"><div><span className="list-letter">{icon}</span><div><h2>{label}</h2><p>{values.length} {values.length === 1 ? 'entry' : 'entries'}</p></div></div></div>
            {values.length ? <ul className="simple-list">{values.map((item) => <li key={item.id}><span>{item.name}</span><small>{formatDate(item.created_at)}</small></li>)}</ul> : <EmptyState>Nothing added yet.</EmptyState>}
            <form className="add-item-form" onSubmit={(event) => addItem(event, key, endpoint)}>
              <input aria-label={`Add ${label.toLowerCase()}`} value={newItems[key]} onChange={(event) => setNewItems((current) => ({ ...current, [key]: event.target.value }))} placeholder={`Add ${label.toLowerCase()}`} />
              <button type="submit" aria-label={`Add ${label}`} disabled={busyAction === key || !newItems[key].trim()}><Plus size={17} /></button>
            </form>
          </article>;
        })}
      </div>
    </div>
  );
}

function TimelineSection({ records, loading, error, type, setType, retry }) {
  return <div className="patient-section-content">
    <div className="section-tools"><p>A chronological view of records shared with you.</p><label className="select-wrap"><span>Type</span><select value={type} onChange={(event) => setType(event.target.value)}><option value="">All records</option>{recordTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><ChevronDown size={14} /></label></div>
    {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={retry} /> : records.length === 0 ? <EmptyState>No records found for this filter.</EmptyState> : <div className="timeline-list">
      {records.map((record) => <article className="timeline-record" key={record.id}><div className="timeline-marker"><FileHeart size={16} /></div><div className="timeline-record-body"><div className="record-topline"><span className={`record-type type-${record.type}`}>{recordTypes.find(([value]) => value === record.type)?.[1] || record.type}</span><span className="record-date"><CalendarDays size={13} />{formatDate(record.created_at, true)}</span></div><h2>{record.title}</h2><p className="record-doctor">Added by <strong>{record.doctor_name || 'Your care team'}</strong></p><p className="record-content">{record.content}</p></div></article>)}
    </div>}
  </div>;
}

function AccessSection({ pending, grants, loading, error, durationHours, setDurationHours, answerRequest, revokeGrant, busyAction, retry }) {
  return <div className="patient-section-content">
    <div className="section-intro"><span className="panel-icon"><ShieldCheck size={17} /></span><p>Choose who can view your records. Approved access expires after the duration you select.</p></div>
    {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={retry} /> : <>
      <section className="access-block"><div className="block-heading"><div><h2>Requests waiting for you</h2><p>Review and respond to care access requests.</p></div><span className="count-pill">{pending.length}</span></div>
        {pending.length === 0 ? <EmptyState>No pending requests.</EmptyState> : <div className="access-list">{pending.map((request) => <article className="access-row" key={request.id}>
          <span className="access-person-icon"><UserRound size={18} /></span><div className="access-row-main"><strong>{request.doctor_name || 'Doctor'}</strong><small>Requested {formatDate(request.requested_at, true)}</small><span className="access-status pending-status">Pending</span></div>
          <div className="access-controls"><label className="duration-control"><span>Approve for</span><select value={durationHours[request.id] || 24} onChange={(event) => setDurationHours((current) => ({ ...current, [request.id]: Number(event.target.value) }))}><option value={1}>1 hour</option><option value={6}>6 hours</option><option value={12}>12 hours</option><option value={24}>24 hours</option><option value={72}>3 days</option><option value={168}>7 days</option></select></label><button className="approve-button" onClick={() => answerRequest(request.id, 'approve')} disabled={busyAction === `${request.id}-approve`}><Check size={14} />Approve</button><button className="deny-button" onClick={() => answerRequest(request.id, 'deny')} disabled={busyAction === `${request.id}-deny`}><X size={14} />Deny</button></div>
        </article>)}</div>}
      </section>
      <section className="access-block grants-block"><div className="block-heading"><div><h2>Your access grants</h2><p>See and revoke access you have approved.</p></div><span className="count-pill">{grants.length}</span></div>
        {grants.length === 0 ? <EmptyState>No access grants yet.</EmptyState> : <div className="access-list">{grants.map((grant) => <article className="access-row grant-row" key={grant.id}>
          <span className="access-person-icon"><UserRound size={18} /></span><div className="access-row-main"><strong>{grant.doctor_name || 'Doctor'}</strong><small>Requested {formatDate(grant.requested_at, true)}</small><span className={`access-status ${grant.status}-status`}>{grant.status}{grant.expires_at && grant.status === 'approved' ? ` · until ${formatDate(grant.expires_at, true)}` : ''}</span></div>
          {grant.status === 'approved' && <button className="revoke-button" onClick={() => revokeGrant(grant.id)} disabled={busyAction === `${grant.id}-revoke`}>Revoke access</button>}
        </article>)}</div>}
      </section>
    </>}
  </div>;
}

function ActivitySection({ auditLogs, emergencyEvents, loading, error, retry }) {
  const events = [
    ...auditLogs.filter((entry) => entry.action !== 'EMERGENCY_ACCESS').map((entry) => ({ key: `audit-${entry.id}`, who: entry.actor_name, role: entry.actor_role, what: entry.action.replaceAll('_', ' ').toLowerCase(), when: entry.created_at, kind: 'audit' })),
    ...emergencyEvents.map((entry) => ({ key: `emergency-${entry.id}`, who: entry.responder_name, role: 'responder', what: `emergency access · ${entry.reason}`, when: entry.started_at, kind: 'emergency' })),
  ].sort((a, b) => new Date(b.when) - new Date(a.when));

  return <div className="patient-section-content">
    <div className="section-intro"><span className="panel-icon warm"><Clock3 size={17} /></span><p>A record of who accessed your information and when.</p></div>
    {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={retry} /> : events.length === 0 ? <EmptyState>No activity to show yet.</EmptyState> : <div className="activity-feed">{events.map((event) => <article className={`activity-event ${event.kind === 'emergency' ? 'emergency-event' : ''}`} key={event.key}>
      <span className="activity-icon">{event.kind === 'emergency' ? <AlertCircle size={16} /> : <Activity size={16} />}</span><div className="activity-copy"><p><strong>{event.who || 'MediPass user'}</strong><span className="activity-role">{event.role}</span></p><span className="activity-what">{event.what}</span>{event.kind === 'emergency' && <p className="activity-reason">Reason: {event.what.split(' · ').slice(1).join(' · ')}</p>}</div><time>{formatDate(event.when, true)}</time>
    </article>)}</div>}
  </div>;
}

export default PatientDashboard;
