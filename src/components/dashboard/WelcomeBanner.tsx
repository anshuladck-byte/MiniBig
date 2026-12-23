import campusPhoto from '../../assets/college/campus.webp';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { profileProgress } from '../../lib/profile';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../lib/preferences';

export function WelcomeBanner() {
  const { student } = useAuth();
  const { prefs } = usePreferences();
  const progress = student && profileProgress(student);
  const name = (student?.display_name || student?.full_name)?.trim().split(/\s+/)[0];
  const date = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return <header className="grid items-center gap-4 rounded-xl border border-campus-divider bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,28%)] sm:p-5">
    <div className="min-w-0">
      <h1 className="page-title">Welcome, {name}</h1>
      <p className="metadata mt-1.5">{date}</p>
      {!prefs.hideUsn && <p className="metadata mt-1 [overflow-wrap:anywhere]">{student?.usn}</p>}
      {progress && progress.percent < 100 && (
        <Link to="/profile?edit=1" className="text-action mt-1 flex-wrap gap-2">
          <span className="tabular-nums">{progress.percent}%</span>
          Complete your profile <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
      <Link to="/#college" className="text-action flex gap-2">
        Around campus <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </div>
    <img src={campusPhoto} alt="" className="hidden h-full max-h-36 w-full rounded-lg object-cover sm:block" />
  </header>;
}
