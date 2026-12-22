import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, GraduationCap, Phone, Plus, Search } from 'lucide-react';
import { Button } from '../common/Button';
import { explain } from '../../lib/api';
import { Action, confirmed, cost, Kind, Session, sessionStatus, tutoringApi, when } from '../../lib/tutoring';
import { TutoringForm } from './TutoringForm';

const tabs = { offer: 'Tutors', request: 'Students seeking help', mine: 'My sessions' };
type Tab = keyof typeof tabs;

export function TutoringBoard() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const tab: Tab = view === 'mine' || view === 'request' ? view : 'offer';
  const [sessions, setSessions] = useState<Session[]>([]);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('');
  const [form, setForm] = useState<{ kind: Kind; slot?: Session }>();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const version = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++version.current;
    try {
      const { data } = await tutoringApi.list();
      if (current === version.current) {
        setSessions(data);
        setLoadError('');
      }
    } catch (err) {
      if (current === version.current) {
        setSessions([]);
        setLoadError(explain(err, 'Unable to load tutoring sessions.'));
      }
    } finally {
      if (current === version.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 15000);
    return () => { window.clearInterval(timer); version.current++; };
  }, [refresh]);

  function switchTab(next: string) {
    setParams({ type: 'tutoring', view: next }, { replace: true });
    setQuery('');
    setMode('');
    setNotice('');
    setError('');
  }

  function open(kind: Kind, slot?: Session) {
    setError('');
    setNotice('');
    setForm({ kind, slot });
  }

  async function save(action: () => Promise<unknown>, message: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setForm(undefined);
      switchTab('mine');
      setNotice(message);
    } catch (err) {
      setError(explain(err, 'Could not save this change. Please try again.'));
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  function controls(s: Session) {
    const button = (action: Action, text: string, prompt: string) => (
      <Button size="sm" disabled={busy} variant={action === 'accept' || action === 'complete' ? 'primary' : 'secondary'}
        onClick={() => {
          if (window.confirm(prompt)) void save(() => tutoringApi.act(s, action), 'Session updated.');
        }}>{text}</Button>
    );
    if (s.state === 'open') return s.mine ? button('cancel', 'Remove post', 'Remove this tutoring post?') :
      <Button size="sm" disabled={busy} onClick={() => open(s.kind, s)}>
        {s.kind === 'offer' ? 'Request session' : 'Offer to tutor'}
      </Button>;
    if (s.state === 'pending') return s.mine ? <>
      {button('accept', 'Accept booking', 'Confirm the time and fee and exchange phone numbers?')}
      {button('decline', 'Decline', 'Decline this reply and reopen the post?')}
    </> : button('withdraw', 'Withdraw reply', 'Withdraw this reply?');
    if (s.state === 'booked' || s.state === 'owner_done' || s.state === 'partner_done') return <>
      {s.starts <= Date.now() / 1000 && !confirmed(s) &&
        button('complete', 'Mark complete', 'Has this tutoring session taken place? Both students must confirm completion.')}
      {s.state === 'booked' && button('cancel', 'Cancel booking', 'Cancel the session for both students?')}
    </>;
    return null;
  }

  const visible = sessions.filter(s => (tab === 'mine' ? s.mine || s.partner_name !== null : s.kind === tab && s.state === 'open' && !s.mine)
    && (!mode || s.mode === mode)
    && [s.subject, s.details, s.owner_name, s.partner_name].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const awaiting = sessions.filter(s => s.mine && s.state === 'pending').length;

  return (
    <section className="space-y-5 pb-8 text-campus-navy">
      <header className="rounded-2xl bg-campus-navy p-6 text-white sm:p-8">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C7DFCD]">
          <GraduationCap size={19} /> Student services
        </p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Peer tutoring</h1>
        <p className="mt-2 text-sm text-campus-mist">Teach a topic or get one-to-one help, online or on campus. Choose a free or paid session.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button icon={<Plus size={16} />} disabled={busy} onClick={() => open('offer')}>Offer tutoring</Button>
          <Button variant="secondary" disabled={busy} onClick={() => open('request')}>Request a tutor</Button>
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Tutoring sessions" className="flex flex-wrap gap-1">
          {Object.entries(tabs).map(([key, title]) => (
            <Button key={key} variant={tab === key ? 'navy' : 'ghost'} size="sm" aria-pressed={tab === key}
              onClick={() => { switchTab(key); void refresh(); }}>
              {title}{key === 'mine' && awaiting > 0 ? ' (' + awaiting + ')' : ''}
            </Button>
          ))}
        </nav>
        <div className="flex flex-wrap gap-2 text-sm">
          <label className="flex flex-1 items-center gap-2 rounded-lg border border-campus-sand-border bg-white px-3 py-2 focus-within:ring-2 focus-within:ring-campus-green">
            <Search size={16} /><input type="search" className="min-w-0 w-full outline-none" aria-label="Search tutoring"
              placeholder="Subject or name" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <select className="rounded-lg border border-campus-sand-border bg-white px-2 py-2" aria-label="Session location"
            value={mode} onChange={e => setMode(e.target.value)}>
            <option value="">All locations</option><option>On campus</option><option>Online</option>
          </select>
        </div>
      </div>
      {loading && <p role="status">Loading sessions…</p>}
      {notice && <p role="status" className="rounded-xl bg-campus-green-subtle p-3 text-sm text-campus-green-dark">{notice}</p>}
      {error && !form && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {loadError && <p role="alert">{loadError} <Button size="sm" onClick={() => void refresh()}>Retry</Button></p>}
      {!loading && !loadError && visible.length === 0 && (
        <div className="rounded-2xl border border-campus-sand bg-white p-8 text-center">
          <GraduationCap className="mx-auto mb-3 text-campus-green" size={30} />
          <h2 className="font-bold">{query || mode ? 'No matching sessions' : tab === 'mine' ? 'No sessions yet'
            : tab === 'offer' ? 'No tutors available yet' : 'No open requests yet'}</h2>
          {query || mode ? <Button className="mt-3" size="sm" variant="subtle" onClick={() => switchTab(tab)}>Clear filters</Button>
            : <p className="mt-2 text-sm text-campus-navy/75">{tab === 'mine' ? 'Your posts, replies and bookings will appear here.'
              : tab === 'offer' ? 'Request a tutor for a subject and time that suit you.' : 'Offer a session so students can find you.'}</p>}
        </div>
      )}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {visible.map(s => (
          <article key={s.id} className="min-w-0 space-y-3 break-words rounded-2xl border border-campus-sand bg-white p-5 shadow-subtle">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-campus-navy/70">{s.kind === 'offer' ? 'Tutor' : 'Tutor wanted'} · {s.mode}</span>
              <strong className="text-campus-green-dark">{cost(s.price)}</strong>
            </div>
            <div>
              <h2 className="text-lg font-bold">{s.subject}</h2>
              <p className="mt-1 text-sm text-campus-navy/75">{s.mine ? 'Your post' : s.owner_name}</p>
            </div>
            <p className="flex items-center gap-2 text-sm font-medium"><CalendarDays size={16} className="shrink-0 text-campus-green" />
              {when(s.starts)} · {s.minutes} min</p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{s.details}</p>
            {s.note && <p className="rounded-xl bg-campus-cream-subtle p-3 text-sm"><strong>{s.mine ? s.partner_name : 'Your reply'}</strong> · {s.note}</p>}
            {s.contact && <a className="inline-flex items-center gap-2 text-sm font-semibold text-campus-green-dark underline" href={'tel:' + s.contact}>
              <Phone size={15} />{s.mine ? s.partner_name : s.owner_name} · {s.contact}</a>}
            <div className="flex flex-wrap items-center gap-2 border-t border-campus-sand pt-3">
              <span className="mr-auto text-xs font-bold text-campus-green-dark">{s.state === 'booked' ? 'Booked' : sessionStatus(s)}</span>
              {controls(s)}
            </div>
          </article>
        ))}
      </div>
      {form && <TutoringForm {...form} busy={busy} error={error} save={save} close={() => {
        if (!busy) { setForm(undefined); setError(''); }
      }} />}
    </section>
  );
}
