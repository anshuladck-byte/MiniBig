import { EyeOff, ListChecks, RefreshCw } from 'lucide-react';
import { usePreferences } from '../lib/preferences';

const options = [
  ['hideUsn', EyeOff, 'Hide my USN', 'Keep your student number off the dashboard and navigation when sharing your screen.'],
  ['showActivity', ListChecks, 'Show my activity', 'Show tutoring sessions, writing jobs, marketplace requests and rides on the dashboard.'],
  ['refreshDashboard', RefreshCw, 'Refresh the dashboard automatically', 'Check for changes every 30 seconds while the dashboard is visible.'],
] as const;

export function SettingsPage() {
  const { prefs, toggle } = usePreferences();
  return <section className="mx-auto max-w-3xl rounded-2xl border border-campus-sand bg-white p-6 text-campus-navy sm:p-8">
    <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
    <p className="mb-4 mt-2 text-sm text-campus-navy/75">Changes are saved automatically for your account on this browser.</p>
    {options.map(([key, Icon, title, detail]) => (
      <button key={key} role="switch" aria-checked={prefs[key]} onClick={() => toggle(key)}
        className="flex w-full items-center gap-4 border-t border-campus-sand py-6 text-left">
        <Icon aria-hidden="true" className="hidden shrink-0 text-campus-green sm:block"/>
        <span className="flex-1"><strong>{title}</strong><span className="mt-1 block text-sm text-campus-navy/75">{detail}</span></span>
        <span className={'w-11 rounded-full p-1 ' + (prefs[key] ? 'bg-campus-green' : 'bg-slate-400')}>
          <span className={'block h-4 w-4 rounded-full bg-white transition-transform ' + (prefs[key] ? 'translate-x-5' : '')} />
        </span>
      </button>
    ))}
  </section>;
}
