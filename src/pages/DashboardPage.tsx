import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { CollegeGuide } from './CollegePage';
import { WelcomeBanner } from '../components/dashboard/WelcomeBanner';
import { QuickActionsGrid } from '../components/dashboard/QuickActionsGrid';
import { resaleApi } from '../lib/resale';
import { tutoringApi, sessionStatus } from '../lib/tutoring';
import { loadJobs, stages } from '../lib/writing';
import { ridesApi, departureLabel } from '../lib/rides';
import { tiffinsApi } from '../lib/tiffins';
import { usePreferences } from '../lib/preferences';

interface Activity { title: string; detail: string; to: string }
interface Overview { counts: (number | undefined)[]; items: Activity[]; partial: boolean }

async function overview(showActivity: boolean): Promise<Overview> {
  const [jobs, meals, rides, interests, market, tutoring] = await Promise.allSettled([
    loadJobs(), tiffinsApi.listings(), ridesApi.list(), showActivity ? tiffinsApi.interests() : undefined, resaleApi.list(), tutoringApi.list(),
  ]);
  const items: Activity[] = [];
  const counts: (number | undefined)[] = [];
  if (jobs.status === 'fulfilled') {
    counts[0] = jobs.value.data.filter(j => j.state === 'open' && !j.mine).length;
    for (const j of jobs.value.data) {
      if (j.state !== 'open' && j.state !== 'done') items.push({ title: j.subject, detail: stages[j.state], to: '/services?view=mine' });
    }
  }
  if (tutoring.status === 'fulfilled') {
    const sessions = tutoring.value.data;
    counts[4] = sessions.filter(s => s.state === 'open' && !s.mine).length;
    for (const session of sessions) {
      if (['pending', 'booked', 'owner_done', 'partner_done'].includes(session.state)) {
        items.push({ title: 'Tutoring · ' + session.subject, detail: sessionStatus(session), to: '/services?type=tutoring&view=mine' });
      }
    }
  }
  if (meals.status === 'fulfilled') counts[1] = meals.value.data.filter(m => m.active && !m.is_owner).length;
  if (interests.status === 'fulfilled') {
    for (const t of interests.value?.data ?? []) {
      if (t.paid || t.status === 'declined' || (!t.active && !t.reference)) continue;
      const detail = t.status === 'pending' ? (t.incoming ? 'Review request' : 'Awaiting approval')
        : t.reported ? (t.incoming ? 'Confirm receipt' : 'Awaiting confirmation') : 'Payment pending';
      items.push({ title: t.title, detail, to: '/tiffins?view=requests' });
    }
  }
  if (rides.status === 'fulfilled') {
    counts[2] = rides.value.data.filter(r => !r.mine && !r.booked && !r.cancelled && r.available).length;
    const trips = rides.value.data.filter(r => (r.mine || r.booked) && !r.cancelled);
    items.unshift(...trips.map(r => ({ title: r.origin + ' → ' + r.destination, detail: departureLabel(r.departure), to: '/rides?view=mine' })));
  }
  if (market.status === 'fulfilled') {
    const available = market.value.data.filter(item => item.status === 'available');
    counts[3] = available.filter(item => !item.mine).length;
    for (const item of available) {
      if (item.requests.some(request => request.decision === 'pending')) {
        items.push({ title: item.title, detail: 'Review buyer requests', to: '/resale?view=mine' });
      } else if (item.contact) {
        items.push({ title: item.title, detail: 'Contact seller', to: '/resale?view=requests' });
      }
    }
  }
  return { counts, items, partial: [jobs, meals, rides, interests, market, tutoring].some(r => r.status === 'rejected') };
}

export function DashboardPage() {
  const { prefs: { showActivity, refreshDashboard } } = usePreferences();
  const [data, setData] = useState<Overview>();
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  const location = useLocation();
  useEffect(() => {
    if (location.hash === '#college') {
      document.getElementById('college')?.focus({ preventScroll: true });
      document.getElementById('college')?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.key, location.hash]);
  const refresh = useCallback(async () => {
    const current = ++version.current;
    setBusy(true);
    const result = await overview(showActivity);
    if (current === version.current) {
      setData(result);
      setBusy(false);
    }
  }, [showActivity]);

  useEffect(() => {
    void refresh();
    const timer = refreshDashboard ? window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000) : undefined;
    return () => { version.current++; window.clearInterval(timer); };
  }, [refresh, refreshDashboard]);

  return <div className="space-y-6 text-campus-navy">
    <WelcomeBanner />
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold tracking-tight">Marketplace</h2>
        <button className="flex items-center gap-2 p-2 text-xs font-bold text-campus-green-dark" disabled={busy} onClick={() => void refresh()}>
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''} />{busy ? 'Updating' : 'Refresh'}
        </button>
      </div>
      {data?.partial && <p role="status" className="mb-3 text-sm">Some updates are unavailable. Refresh to try again.</p>}
      <QuickActionsGrid counts={data?.counts ?? []}/>
    </section>
    {showActivity && !!data?.items.length && <section>
      <h2 className="mb-3 text-lg font-extrabold tracking-tight">My activity</h2>
      <div className="divide-y divide-campus-sand overflow-hidden rounded-2xl border border-campus-sand bg-white">
        {data.items.slice(0, 6).map((item, i) =>
          <Link key={i} to={item.to} className="flex items-center gap-3 px-5 py-4 text-sm hover:bg-campus-cream-subtle">
            <span className="min-w-0 flex-1 truncate font-semibold">{item.title}</span>
            <span className="max-w-[45%] text-xs text-campus-navy/75">{item.detail}</span>
            <ArrowRight size={16} className="text-campus-green"/>
          </Link>)}
      </div>
    </section>}
    <CollegeGuide />
  </div>;
}
