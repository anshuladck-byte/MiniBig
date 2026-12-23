import { EyeOff, ListChecks, RefreshCw } from 'lucide-react';
import { usePreferences } from '../lib/preferences';

const options = [
  ['hideUsn', EyeOff, 'Hide my USN', 'Keep your student number off the dashboard and navigation when sharing your screen.'],
  ['showActivity', ListChecks, 'Show my activity', 'Show tutoring sessions, writing jobs, marketplace requests and rides on the dashboard.'],
  ['refreshDashboard', RefreshCw, 'Refresh the dashboard automatically', 'Check for changes every 30 seconds while the dashboard is visible.'],
] as const;

export function SettingsPage() {
  const { prefs, toggle } = usePreferences();
  return <section className="mx-auto max-w-3xl rounded-xl border border-campus-divider bg-white p-4 text-campus-navy sm:p-6">
    <h1 className="page-title">Settings</h1>
    <p className="mb-4 mt-2 text-sm text-campus-navy/75">Changes are saved automatically for your account on this browser.</p>
    {options.map(([key, Icon, title, detail]) => (
      <button key={key} role="switch" aria-checked={prefs[key]} onClick={() => toggle(key)}
        className="flex min-h-12 w-full items-center gap-3 border-t border-campus-divider py-4 text-left sm:gap-4">
        <Icon aria-hidden="true" className="hidden shrink-0 text-campus-green sm:block"/>
        <span className="min-w-0 flex-1"><strong className="card-title">{title}</strong><span className="metadata mt-1 block max-w-prose">{detail}</span></span>
        <span className={'w-11 shrink-0 rounded-full p-1 ' + (prefs[key] ? 'bg-campus-green' : 'bg-[#66716B]')}>
          <span className={'block h-4 w-4 rounded-full bg-white transition-transform ' + (prefs[key] ? 'translate-x-5' : '')} />
        </span>
      </button>
    ))}
  </section>;
}
