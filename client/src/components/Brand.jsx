import { HeartPulse } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Brand({ compact = false }) {
  return (
    <Link className={`brand ${compact ? 'brand-compact' : ''}`} to="/" aria-label="MediPass home">
      <span className="brand-mark"><HeartPulse size={19} strokeWidth={2.2} /></span>
      <span>MediPass</span>
    </Link>
  );
}