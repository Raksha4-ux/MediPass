import { ArrowUpRight, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import Brand from './Brand';

export default function AuthLayout({ children, mode }) {
  return (
    <main className="auth-shell">
      <section className="auth-visual" aria-label="MediPass overview">
        <div className="visual-grain" />
        <header className="visual-header"><Brand /></header>
        <div className="visual-copy">
          <div className="eyebrow light-eyebrow"><span className="status-dot" /> YOUR HEALTH, CONNECTED</div>
          <h1>Care travels<br />better <em>together.</em></h1>
          <p>One secure place for the details that help your care team see the whole picture.</p>
          <div className="visual-note">
            <span className="note-icon"><ShieldCheck size={18} /></span>
            <span><strong>Private by design</strong><small>You choose who gets access.</small></span>
            <ArrowUpRight size={17} className="note-arrow" />
          </div>
        </div>
        <div className="visual-footer"><span>MEDIPASS HEALTH PORTAL</span><span>01 — SECURE ACCESS</span></div>
        <div className="visual-orbit orbit-one" />
        <div className="visual-orbit orbit-two" />
        <div className="visual-cross"><Sparkles size={16} /></div>
      </section>

      <section className="auth-panel">
        <header className="mobile-brand"><Brand /></header>
        <div className="auth-content" key={mode}>
          <div className="auth-kicker"><LockKeyhole size={14} /> SECURE PORTAL</div>
          {children}
          <p className="auth-legal">By continuing, you agree to keep your health information private and secure.</p>
        </div>
        <footer className="auth-footer"><span>© 2026 MediPass</span><span>Built around your care</span></footer>
      </section>
    </main>
  );
}