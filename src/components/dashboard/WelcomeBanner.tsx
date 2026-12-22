import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../lib/preferences';

export function WelcomeBanner() {
  const { student } = useAuth();
  const { prefs } = usePreferences();
  const name = student?.full_name.trim().split(/\s+/)[0];
  const date = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return <header className="relative flex min-h-48 items-center overflow-hidden rounded-3xl bg-campus-navy p-6 text-white sm:min-h-56 sm:p-9">
    <img src="/campus.svg" alt="" className="absolute bottom-0 right-0 w-44 sm:w-[51%] sm:max-w-[510px]" />
    <div className="relative w-full pb-12 sm:w-1/2 sm:pb-0">
      <p className="text-xs font-bold uppercase tracking-widest text-[#ffdc97]">{date}</p>
      <h1 className="mt-3 break-words text-3xl font-extrabold tracking-tight xl:text-4xl">Welcome, {name}</h1>
      {!prefs.hideUsn && <p className="mt-3 text-sm font-medium tracking-wide text-campus-mist">{student?.usn}</p>}
    </div>
  </header>;
}
