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
  return <header className="relative flex min-h-48 items-center overflow-hidden rounded-3xl bg-campus-navy p-6 text-white sm:min-h-56 sm:p-9">
    <img src={campusPhoto} alt="" className="absolute inset-0 h-full w-full object-cover object-center" />
    <div className="absolute inset-0 bg-gradient-to-r from-[#102333] via-[#102333]/75 to-[#102333]/25" />
    <div className="relative w-full pb-12 sm:w-2/3 sm:pb-0">
      <p className="text-xs font-bold uppercase tracking-widest text-[#ffdc97]">{date}</p>
      <h1 className="mt-3 break-words text-3xl font-extrabold tracking-tight xl:text-4xl">Welcome, {name}</h1>
      {!prefs.hideUsn && <p className="mt-3 text-sm font-medium tracking-wide text-campus-mist">{student?.usn}</p>}
      {progress && progress.percent < 100 && (
        <Link to="/profile?edit=1" className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20">
          <span className="text-[#ffdc97]">{progress.percent}%</span>
          Complete your profile <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
    </div>
    <Link to="/college" className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full bg-campus-navy/90 px-4 py-2 text-xs font-bold text-white hover:bg-campus-navy">Explore KLS GIT <ArrowRight size={14}/></Link>
  </header>;
}
