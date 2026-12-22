import { useEffect, useState } from 'react';
import { Car, ChevronLeft, ChevronRight, GraduationCap, NotebookPen, ReceiptText, RefreshCw, Search, Utensils } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import api, { explain } from '../lib/api';
import { formatPrice } from '../lib/tiffins';

interface Entry {
  id: number;
  service: 'writing' | 'tiffin';
  reference: string;
  title: string;
  provider: string;
  provider_id: number;
  gross: number;
  fee: number;
  received: 0 | 1;
  revision: number;
  earned_at: number | null;
  changed_at: number | null;
}

interface Dashboard {
  totals: { sales: number; earned: number; collected: number; due_count: number; tiffin_fees: number };
  activity: { students: number; tiffins: number; writing: number; rides: number; in_progress: number; awaiting_confirmation: number };
  entries: Entry[];
  count: number;
  subtotal: number;
  page: number;
  pages: number;
  updated_at: number;
}

const headers = () => ({ Authorization: 'Bearer ' + localStorage.getItem('campus_token') });
const date = (seconds: number, withDay = true) => new Date(seconds * 1000).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: withDay ? 'medium' : undefined, timeStyle: 'short',
}) + ' IST';
const defaults = { status: 'all', service: 'all', page: 1, q: '' };

function Overview({ totals, activity }: Dashboard) {
  const { earned, collected, due_count } = totals;
  const stats = [
    [GraduationCap, 'Students', activity.students],
    [Utensils, 'Available tiffins', activity.tiffins],
    [NotebookPen, 'Open writing posts', activity.writing],
    [Car, 'Bookable rides', activity.rides],
  ] as const;
  return (
    <section className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl bg-[#172B3A] p-5 sm:p-6 text-white flex flex-col justify-between gap-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-sm font-medium">
            Outstanding commission
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs whitespace-nowrap">{due_count} due</span>
          </div>
          <p className="mt-2 text-4xl font-bold tracking-tight break-words">{formatPrice(earned - collected)}</p>
        </div>
        <div className="text-xs text-white/80">
          <div className="rounded-full bg-white/15 mb-3 h-1.5">
            <div className="rounded-full bg-[#91D6AC] h-full" style={{ width: (earned ? collected * 100 / earned : 0) + '%' }} />
          </div>
          <div className="flex flex-wrap gap-2 justify-between">
            <span>Received <strong className="text-white">{formatPrice(collected)}</strong></span>
            <span>Earned all time <strong className="text-white">{formatPrice(earned)}</strong></span>
          </div>
        </div>
      </div>
      <div className="rounded-2xl bg-white border border-[#EDE4D4] p-5 sm:p-6">
        <h2 className="font-semibold">Campus activity</h2>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-4 mt-4">
          {stats.map(([Icon, label, number]) => (
            <div key={label} className="flex items-center gap-2 sm:gap-3">
              <Icon size={18} className="text-[#347653] shrink-0" />
              <div><dt className="text-xs text-slate-600">{label}</dt><dd className="text-lg font-bold">{number}</dd></div>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-slate-600">{activity.in_progress} ongoing writing jobs · {activity.awaiting_confirmation} payments awaiting confirmation</p>
      </div>
    </section>
  );
}

export function AdminPage() {
  const [data, setData] = useState<Dashboard>();
  const [filters, setFilters] = useState(defaults);
  const [search, setSearch] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [selected, setSelected] = useState<Entry>();
  const reload = () => setRefresh(n => n + 1);

  useEffect(() => {
    const timer = setTimeout(() => setFilters(old => old.q === search ? old : { ...old, q: search, page: 1 }), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    setError('');
    api.get<Dashboard>('/admin/dashboard', { headers: headers(), params: filters, signal })
      .then(response => { if (!signal.aborted) setData(response.data); })
      .catch(err => {
        if (signal.aborted) return;
        setData(undefined);
        setError(explain(err, 'Could not load the dashboard. Please refresh.'));
      })
      .finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [filters, refresh]);

  async function update(entry: Entry) {
    setSaving(true);
    try {
      await api.post('/admin/commissions/' + entry.id, {
        received: !entry.received, revision: entry.revision,
      }, { headers: headers() });
      setMessage(entry.reference + (entry.received ? ' marked due.' : ' marked received.'));
    } catch (err) {
      setMessage(explain(err, 'Could not confirm the change. Check the latest status.'));
    } finally {
      setSelected(undefined);
      setSaving(false);
      reload();
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5 text-[#172B3A] tabular-nums">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Admin dashboard</h1>
        <div className="flex items-center gap-3">
          {data && <span className="text-xs text-slate-600">Updated {date(data.updated_at, false)}</span>}
          <Button size="sm" variant="secondary" disabled={busy} onClick={reload}
            icon={<RefreshCw size={14} className={busy ? 'animate-spin' : ''} />}>Refresh</Button>
        </div>
      </header>
      {message && <div role="status" className="flex items-center justify-between rounded-xl bg-white px-4 py-2 text-sm">
        {message}<Button variant="ghost" size="sm" onClick={() => setMessage('')}>Dismiss</Button>
      </div>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {busy && !data && <p role="status">Loading dashboard…</p>}
      {data && <>
        <Overview {...data} />
        <section className="bg-white rounded-2xl border border-[#EDE4D4] overflow-hidden" aria-busy={busy}>
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-lg">Commissions</h2>
                <p className="mt-1 text-xs text-slate-600">
                  All time · Tiffins (5%) {formatPrice(data.totals.tiffin_fees)} · Writing (2%) {formatPrice(data.totals.earned - data.totals.tiffin_fees)} · Rides exempt
                </p>
              </div>
              <div className="flex flex-wrap rounded-xl bg-[#F5F0E4] p-1 text-xs font-medium">
                {['all', 'due', 'received'].map(status => (
                  <button key={status} aria-pressed={filters.status === status}
                    onClick={() => setFilters({ ...filters, status, page: 1 })}
                    className="rounded-lg px-3 py-2 capitalize aria-pressed:bg-white aria-pressed:shadow-sm">
                    {status} {status === 'all' ? data.totals.sales : status === 'due' ? data.totals.due_count : data.totals.sales - data.totals.due_count}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <label className="flex flex-1 min-w-40 items-center gap-2 border border-[#E2DCCE] rounded-lg px-3 focus-within:ring-2 focus-within:ring-[#347653]">
                <Search size={16} className="text-slate-500 shrink-0" />
                <input type="search" aria-label="Search commissions" placeholder="Name, #ID, title or reference" maxLength={80}
                  className="min-w-0 w-full py-2 outline-none" value={search} onChange={e => setSearch(e.target.value)} />
              </label>
              <select className="rounded-lg border border-[#E2DCCE] px-3 py-2" value={filters.service} aria-label="Service"
                onChange={e => setFilters({ ...filters, service: e.target.value, page: 1 })}>
                <option value="all">All services</option><option value="tiffin">Tiffins</option><option value="writing">Writing</option>
              </select>
            </div>
          </div>
          {data.count > 0 && (filters.q || filters.status !== 'all' || filters.service !== 'all') && (
            <div className="bg-[#FAF8F2] px-4 sm:px-5 py-3 text-xs flex justify-between gap-2" role="status">
              <span>{data.count} {data.count === 1 ? 'match' : 'matches'}</span>
              <strong>{filters.status === 'all' ? 'Commission' : filters.status === 'due' ? 'Due' : 'Received'} · {formatPrice(data.subtotal)}</strong>
            </div>
          )}
          {!data.count && <div className="text-center border-t border-[#EDE4D4] py-10 px-5 text-sm">
            <ReceiptText className="mx-auto mb-3 text-[#347653]" />
            {data.totals.sales ? <>
              <p>No matching commissions.</p>
              <Button className="mt-3" variant="subtle" size="sm" onClick={() => { setFilters(defaults); setSearch(''); }}>Clear filters</Button>
            </> : <>
              <p className="font-semibold">No commissions yet</p>
              <p className="mt-1 text-slate-600">Confirmed tiffin sales and completed, fully paid writing jobs will appear here.</p>
            </>}
          </div>}
          {data.entries.map(entry => {
            const Icon = entry.service === 'writing' ? NotebookPen : Utensils;
            return (
              <button key={entry.id} disabled={busy} onClick={() => setSelected(entry)}
                className="w-full flex items-center gap-3 border-t border-[#EDE4D4] px-4 sm:px-5 py-4 hover:bg-[#FAF8F2] text-left text-sm disabled:opacity-50">
                <span className="hidden sm:block rounded-xl bg-[#EAF3ED] text-[#347653] p-2.5"><Icon size={18} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{entry.title}</span>
                  <span className="block truncate text-xs mt-1 text-slate-600">{entry.reference} · {entry.provider} #{entry.provider_id}</span>
                </span>
                <span className="flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-6">
                  <strong>{formatPrice(entry.fee)}</strong>
                  <span className={'text-xs text-center w-20 font-medium rounded-full py-1 ' + (entry.received ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900')}>
                    {entry.received ? 'Received' : 'Due'}
                  </span>
                </span>
                <ChevronRight size={16} className="text-slate-400" />
              </button>
            );
          })}
          {data.pages > 1 && <div className="border-t p-4 flex items-center justify-between gap-2 text-xs">
            <Button size="sm" variant="secondary" disabled={busy || data.page <= 1} icon={<ChevronLeft size={14} />}
              onClick={() => setFilters({ ...filters, page: data.page - 1 })}>Previous</Button>
            {data.page} / {data.pages}
            <Button size="sm" variant="secondary" disabled={busy || data.page >= data.pages} iconRight={<ChevronRight size={14} />}
              onClick={() => setFilters({ ...filters, page: data.page + 1 })}>Next</Button>
          </div>}
        </section>
      </>}
      {selected && <Modal isOpen maxWidth="sm" title={'Commission ' + selected.reference}
        onClose={() => { if (!saving) setSelected(undefined); }}
        subtitle={selected.service === 'writing' ? 'Writing · 2%' : 'Tiffin · 5%'}>
        <div className="space-y-4 text-sm break-words">
          <div><p className="font-semibold">{selected.title}</p>
            <p className="text-slate-600">{selected.provider} #{selected.provider_id}</p></div>
          <dl className="space-y-2">
            <div className="flex justify-between"><dt>Order total</dt><dd>{formatPrice(selected.gross)}</dd></div>
            <div className="flex justify-between font-bold"><dt>Commission {selected.received ? 'received' : 'due'}</dt><dd>{formatPrice(selected.fee)}</dd></div>
            <div className="flex justify-between text-xs text-slate-600"><dt>Earned</dt><dd>{selected.earned_at ? date(selected.earned_at) : 'Date unavailable'}</dd></div>
            {selected.changed_at && <div className="flex justify-between text-xs text-slate-600"><dt>Last updated</dt><dd>{date(selected.changed_at)}</dd></div>}
          </dl>
          <p className="rounded-lg bg-[#FAF8F2] p-3 text-xs leading-relaxed">{selected.received
            ? 'Reopen this commission if it was marked received by mistake. The previous receipt stays in the history.'
            : 'Only mark this received once you have verified the commission payment. This action does not transfer money.'}</p>
          <Button className="w-full" disabled={saving} onClick={() => update(selected)} variant={selected.received ? 'secondary' : 'primary'}>
            {saving ? 'Saving…' : selected.received ? 'Mark as due again' : 'Mark ' + formatPrice(selected.fee) + ' as received'}
          </Button>
        </div>
      </Modal>}
    </div>
  );
}
