import { useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Clock, PencilLine, Search } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { formatPrice } from '../../lib/tiffins';
import { explain } from '../../lib/api';
import { Job, Kind, loadJobs, stages, submitJob, terms } from '../../lib/writing';
import { WritingForm } from './WritingForm';

const tabs = { offer: 'Writers', request: 'Requests', mine: 'My posts & bookings' };
type Tab = keyof typeof tabs;

export function WritingBoard() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const tab: Tab = view === 'mine' || view === 'request' ? view : 'offer';
  const setTab = (value: Tab) => setParams({ view: value }, { replace: true });
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<{ kind: Kind; job?: Job }>();
  const [checkout, setCheckout] = useState<Job>();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const sequence = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    try {
      const result = await loadJobs();
      if (sequence.current === id) {
        setJobs(result.data);
        setLoadError('');
      }
    } catch (e) {
      if (sequence.current === id) setLoadError(explain(e, 'Unable to reach the writing board. Please try again.'));
    } finally {
      if (sequence.current === id) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 12000);
    return () => { clearInterval(timer); sequence.current++; };
  }, [refresh]);

  function close() {
    if (!busy) { setForm(undefined); setCheckout(undefined); setError(''); }
  }

  async function save(path: string, data?: unknown) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await submitJob(path, data);
      setNotice(!path ? 'Published on the writing board.' : path.endsWith('/reply') ? 'Reply sent for approval.' : 'Updated your posts and bookings.');
      setForm(undefined);
      setCheckout(undefined);
      setTab('mine');
      setQuery('');
      await refresh();
    } catch (e) {
      setError(explain(e, 'Unable to reach the writing board. Please try again.'));
      await refresh();
    } finally { setBusy(false); }
  }

  const visible = jobs.filter(j => (tab === 'mine' ? j.mine || j.state !== 'open' : j.kind === tab && j.state === 'open')
    && [j.subject, j.category, j.details, j.owner_name, j.partner_name].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  const pay = jobs.find(j => j.id === checkout?.id && j.revision === checkout.revision && j.uri);
  const alert = error && <p role="alert" className="text-sm text-red-800">{error}</p>;

  function actions(j: Job) {
    const button = (action: string, label: string, prompt?: string) => (
      <Button size="sm" disabled={busy} variant={['decline','remove','withdraw'].includes(action) ? 'secondary' : 'primary'}
        onClick={() => { if (!prompt || window.confirm(prompt)) void save('/' + j.id + '/' + j.revision + '/' + action); }}>{label}</Button>
    );
    switch (j.state) {
      case 'open': return j.mine ? button('remove', 'Remove post', 'Remove this post?') :
        <Button size="sm" onClick={() => { setError(''); setForm({ kind: j.kind, job: j }); }}>
          {j.kind === 'offer' ? 'Request writer' : 'Apply to write'}
        </Button>;
      case 'pending': return j.mine ? <>
        {button('accept','Accept','Accept these terms and exchange phone numbers?')}{button('decline','Decline')}
      </> : button('withdraw','Withdraw reply');
      case 'advance': case 'balance': return j.writer ? 'Waiting for payment' :
        <Button size="sm" onClick={() => { setError(''); setCheckout(j); }}>Pay {formatPrice(j[j.state])}</Button>;
      case 'advance_reported': case 'balance_reported': {
        const amount = j.state === 'advance_reported' ? j.advance : j.balance;
        return j.writer ? button('confirm', 'Confirm receipt of ' + formatPrice(amount),
          'Check your bank for ' + formatPrice(amount) + ' for this instalment. Have you received it?') : 'Waiting for writer confirmation';
      }
      case 'working': case 'delivered': case 'client_confirmed':
        if (j.state === (j.writer ? 'delivered' : 'client_confirmed')) return 'You marked this complete';
        return button('complete', 'Mark complete', j.writer
          ? 'Have you finished and handed over the work?'
          : 'Have you received and approved the finished work?');
      case 'done': return j.writer ? `W-${j.id} · Commission ${j.commission_received ? 'received' : 'due'} · ${formatPrice(j.fee)}` : 'Paid in full';
    }
  }

  return <section className="space-y-5 pb-10 text-[#172B3A]">
    <header className="rounded-2xl bg-[#172B3A] p-6 text-white sm:p-8">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C7DFCD]"><BookOpen size={18} /> Student services</div>
      <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">Journal & assignment writing</h1>
      <p className="mt-2 text-sm text-[#E2E9E8]">Set a per-page rate, agree on drawings and choose when to pay. Each post covers one job.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button icon={<PencilLine size={16} />} onClick={() => { setError(''); setForm({kind:'offer'}); }}>Offer a Service</Button>
        <Button variant="secondary" onClick={() => { setError(''); setForm({kind:'request'}); }}>Request a writer</Button>
      </div>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-1">{(Object.keys(tabs) as Tab[]).map(key =>
        <Button key={key} size="sm" aria-pressed={tab === key} variant={tab === key ? 'navy' : 'ghost'}
          onClick={() => { setTab(key); setNotice(''); setError(''); setQuery(''); void refresh(); }}>{tabs[key]}</Button>)}</div>
      <label className="flex items-center gap-2 rounded-lg border border-[#EDE4D4] bg-white px-3 py-2">
        <Search size={16}/><input aria-label="Search writing posts" className="w-44 text-sm" placeholder="Subject or student" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
    </div>
    {notice && <p role="status" className="text-sm text-[#235037]">{notice}</p>}
    {loadError && <p role="alert">{loadError} <button onClick={() => void refresh()} className="underline">Retry</button></p>}
    {!form && !pay && alert}
    {loading ? <p>Loading writing posts…</p> : !visible.length && !loadError && (
      <div className="rounded-xl border border-dashed border-[#CEC8B9] bg-white px-6 py-12 text-center">
        <PencilLine className="mx-auto mb-3 text-[#347653]" />
        <h2 className="font-bold">{query ? 'No matching posts' : tab === 'offer' ? 'No writers available yet' : tab === 'request' ? 'No open requests yet' : 'No posts or bookings yet'}</h2>
        <p className="mt-2 text-sm">{query ? 'Try another subject or name.' : 'Offer your writing skills or post the work you need above.'}</p>
      </div>
    )}
    <div className="grid gap-4 xl:grid-cols-2">{visible.map(j => {
      const capacity = j.kind === 'offer' && j.state === 'open';
      const due = j.deadline ? new Date(j.deadline * 1000).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}) : '';
      return <article key={j.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#EDE4D4] bg-white p-5 text-sm shadow-subtle">
        <div className="flex flex-wrap justify-between gap-2 text-xs font-bold text-[#347653]">
          <span>{j.category} · {j.kind === 'offer' ? 'Writing offer' : 'Writing request'}</span>
          <span>{j.mine && 'Your post · '}{stages[j.state]}</span>
        </div>
        <div><h2 className="break-words text-lg font-bold">{j.subject}</h2>
          <p className="text-xs">{j.owner_name}{j.partner_name && ' · ' + j.partner_name}</p></div>
        <p className="whitespace-pre-wrap break-words">{j.details}</p>
        {j.brief && <p className="break-words rounded-lg bg-[#FAF8F2] p-3"><b>{j.partner_name}</b> · {j.brief}</p>}
        <p className="flex flex-wrap items-center gap-2 text-xs"><Clock size={14} />{due ? 'Due ' + due : j.hours + ' hours from acceptance'} · {(j.booked_drawings ?? j.drawings) ? capacity ? 'Can draw' : 'Includes drawings' : 'Text only'}</p>
        <div className="mt-auto space-y-1 rounded-xl bg-[#EAF3ED] p-3 text-[#235037]">
          <div className="flex flex-wrap justify-between gap-2 font-bold">
            <span>{capacity && 'Up to '}{j.booked_pages ?? j.pages} pages × {formatPrice(j.rate)}</span>
            <span>{formatPrice(j.total)} incl. 2% ({formatPrice(j.fee)})</span>
          </div>
          <p className="text-xs">{terms[j.terms]}</p>
          {j.terms === 'split' && <p className="text-xs">{formatPrice(j.advance)} upfront · {formatPrice(j.balance)} on completion</p>}
        </div>
        {['working', 'delivered', 'client_confirmed'].includes(j.state) && (
          <p className="text-xs font-semibold">
            Writer {j.state === 'delivered' ? '✓ confirmed' : 'pending'} · Client {j.state === 'client_confirmed' ? '✓ confirmed' : 'pending'}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          {j.contact && <a className="font-bold underline" href={'tel:' + j.contact}>{j.contact}</a>}
          {actions(j)}
        </div>
      </article>;
    })}</div>
    {form && <WritingForm {...form} busy={busy} save={save} close={close} error={error} />}
    {pay && pay.uri && <Modal isOpen title={'Pay ' + formatPrice(pay.state === 'advance' ? pay.advance : pay.balance)} onClose={close} maxWidth="sm">
      <div className="space-y-3 text-center text-sm">
        <p>{pay.subject} · {stages[pay.state]}</p>
        <QRCodeSVG title="Pay the writer by UPI" className="mx-auto" value={pay.uri} size={210} marginSize={4} />
        <p className="break-all font-bold">{pay.upi}</p>
        <a className="underline" href={pay.uri}>Open UPI app</a>
        <p>Check the recipient and amount. Pay once, then report a successful transfer for the writer to confirm.</p>
        {alert}
        <Button disabled={busy} onClick={() => void save('/' + pay.id + '/' + pay.revision + '/report')}>I’ve paid</Button>
      </div>
    </Modal>}
  </section>;
}
