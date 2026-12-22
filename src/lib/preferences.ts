import { useSyncExternalStore } from 'react';
import { useAuth } from '../context/AuthContext';

const defaults = { hideUsn: false, showActivity: true, refreshDashboard: true };

function subscribe(onChange: () => void) {
  window.addEventListener('campus-preferences', onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener('campus-preferences', onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function usePreferences() {
  const { student } = useAuth();
  const key = 'campus:prefs:' + student?.usn;
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(key), () => null);
  let prefs = defaults;
  if (raw) {
    try { prefs = { ...defaults, ...JSON.parse(raw) }; } catch { /* Ignore corrupt browser data. */ }
  }
  function toggle(field: keyof typeof defaults) {
    localStorage.setItem(key, JSON.stringify({ ...prefs, [field]: !prefs[field] }));
    window.dispatchEvent(new Event('campus-preferences'));
  }
  return { prefs, toggle };
}
