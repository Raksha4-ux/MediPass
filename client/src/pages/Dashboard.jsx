import { Activity, ArrowUpRight, Bell, ClipboardPlus, FileHeart, HeartPulse, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Brand from '../components/Brand';

const roleDetails = {
  patient: {
    label: 'Patient portal',
    title: 'Your health,\nin view.',
    description: 'Your personal health record and care connections, all in one place.',
    Icon: HeartPulse,
    actions: ['Personal profile', 'Health timeline', 'Access & consent'],
  },
  doctor: {
    label: 'Care team workspace',
    title: 'Care starts\nwith context.',
    description: 'Keep a clearer picture of the people and records you care for.',
    Icon: ClipboardPlus,
    actions: ['Patient records', 'Access requests', 'Recent activity'],
  },
  responder: {
    label: 'Emergency response',
    title: 'The right details,\nwhen they matter.',
    description: 'Critical patient information is available through authorized emergency access.',
    Icon: ShieldCheck,
    actions: ['Emergency access', 'Patient lookup', 'Recent activity'],
  },
};

const actionIcons = [UserRound, FileHeart, ShieldCheck];

export default function Dashboard({ role }) {
  const { user, logout } = useAuth();
  const details = roleDetails[role];
  const Icon = details.Icon;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-nav">
        <Brand compact />
        <div className="dashboard-nav-right">
          <span className="role-badge"><span />{details.label}</span>
          <button className="logout-button" onClick={logout} title="Sign out"><LogOut size={17} /><span>Sign out</span></button>
        </div>
      </header>
      <div className="dashboard-content">
        <div className="welcome-line"><span className="welcome-dot" /> SECURE WORKSPACE <span className="welcome-separator">/</span> {role.toUpperCase()}</div>
        <section className="dashboard-hero">
          <div className="dashboard-copy">
            <div className="dash-icon"><Icon size={22} /></div>
            <h1>{details.title.split('\n').map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>)}</h1>
            <p>{details.description}</p>
            <div className="user-chip"><span className="user-avatar">{(user?.name || user?.email || role).charAt(0).toUpperCase()}</span><span><strong>{user?.name || `${role[0].toUpperCase()}${role.slice(1)}`}</strong><small>Signed in as {role}</small></span></div>
          </div>
          <div className="dashboard-art" aria-hidden="true">
            <div className="art-ring ring-a" /><div className="art-ring ring-b" />
            <div className="art-core"><Activity size={40} strokeWidth={1.4} /></div>
            <div className="art-float float-one"><HeartPulse size={18} /></div>
            <div className="art-float float-two"><Bell size={17} /></div>
            <div className="art-caption">CARE, CONNECTED</div>
          </div>
        </section>
        <section className="dashboard-section">
          <div className="section-heading"><div><p className="form-step">YOUR WORKSPACE</p><h2>What would you like to do?</h2></div><span className="section-count">0{details.actions.length} AREAS</span></div>
          <div className="dashboard-actions">
            {details.actions.map((action, index) => {
              const ActionIcon = actionIcons[index];
              return <div className="dashboard-action" key={action}><span className={`action-icon action-${index}`}><ActionIcon size={19} /></span><span className="action-copy"><strong>{action}</strong><small>Coming soon</small></span><ArrowUpRight size={16} className="action-arrow" /></div>;
            })}
          </div>
        </section>
        <footer className="dashboard-footer"><span>MEDIPASS</span><span><ShieldCheck size={14} /> Your information stays protected</span></footer>
      </div>
    </main>
  );
}