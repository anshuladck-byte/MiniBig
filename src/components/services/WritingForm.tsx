import { FormEvent, useState } from 'react';
import { Job, Kind, Terms, quote, terms } from '../../lib/writing';
import { formatPrice } from '../../lib/tiffins';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

const input = 'block w-full mt-1 rounded-lg border border-[#dcdace] bg-white px-3 py-2 font-normal focus:ring-2 focus:ring-[#347653]';

interface Props {
  kind: Kind;
  job?: Job;
  close: () => void;
  save: (path: string, data: unknown) => void;
  busy: boolean;
  error: string;
}

export function WritingForm({kind, job, close, save, busy, error}: Props) {
  const writer = job ? kind === 'request' : kind === 'offer';
  const [pages, setPages] = useState(String(job?.pages ?? ''));
  const [price, setPrice] = useState(job ? String(job.rate / 100) : '');
  const [plan, setPlan] = useState<Terms>(job?.terms ?? 'split');
  const [draw, setDraw] = useState(false);
  const rate = Math.round(Number(price) * 100);
  const amounts = quote(Number(pages), rate, plan);
  const title = job ? (writer ? 'Apply to write' : 'Request this writer') : writer ? 'Offer a writing service' : 'Request a writer';

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const field = (name: string) => String(form.get(name) ?? '').trim();
    const common = { phone: field('phone'), upi: field('upi'), pages: Number(pages), drawings: draw };
    if (job) {
      save('/' + job.id + '/reply', { ...common, brief: field('details') });
    } else {
      save('', { ...common, kind, subject: field('subject'), category: field('category'),
        details: field('details'), rate, terms: plan, hours: Number(field('hours')),
        deadline: writer ? 0 : Math.floor(new Date(field('date')).getTime() / 1000) });
    }
  }

  return <Modal isOpen title={title} onClose={close} maxWidth="xl">
    <form onSubmit={submit} className="grid gap-4 text-sm font-semibold sm:grid-cols-2">
      {job ? <div className="sm:col-span-2">{job.category} · {job.subject}
        <p className="font-normal">{job.hours ? job.hours + ' hours from acceptance' : 'Due ' + new Date(job.deadline * 1000).toLocaleString()} · {terms[plan]}</p>
      </div> : <>
        <label>Content type<select name="category" className={input}><option>Journal</option><option>Assignment</option></select></label>
        <label>Subject or title<input required minLength={2} maxLength={90} name="subject" className={input} placeholder="Engineering mechanics" /></label>
      </>}
      <label className="sm:col-span-2">{job && writer ? 'Your experience and availability' : 'Content and instructions'}
        <textarea className={input} name="details" rows={2} required minLength={3} maxLength={600}
          placeholder={writer ? 'Subjects, handwriting style, diagrams you can handle…' : 'Topic, source notes, formatting, number of diagrams…'} />
      </label>
      <label>{!job && writer ? 'Maximum pages' : 'Pages'}{job && !writer ? ' (up to ' + job.pages + ')' : ''}
        <input className={input} type="number" min={1} max={job?.pages ?? 1000} required value={pages} readOnly={!!job && writer} onChange={e => setPages(e.target.value)} />
      </label>
      <label>Rate per page (₹)<input className={input} type="number" min={1} max={1000} step="0.01" required readOnly={!!job} value={price} onChange={e => setPrice(e.target.value)} /></label>
      {!job && <>
        {writer ? <label>Turnaround in hours<input name="hours" required type="number" min={1} max={2160} className={input} placeholder="24" /></label>
          : <label>Deadline (local time)<input name="date" required type="datetime-local" className={input} /></label>}
        <label>Payment terms<select className={input} value={plan} onChange={e => setPlan(e.target.value as Terms)}>
          {Object.entries(terms).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
      </>}
      <label className="sm:col-span-2 flex items-center gap-2">
        <input type="checkbox" checked={draw} disabled={!!job && !writer && !job.drawings}
          required={!!job && writer && !!job.drawings} onChange={e => setDraw(e.target.checked)} />
        {writer ? 'I can include drawings at this rate' : job && !job.drawings ? 'This writer handles text only' : 'My pages include drawings or diagrams'}
        {job && writer && !!job.drawings && ' (required)'}
      </label>
      <label>Phone after acceptance<input name="phone" type="tel" required pattern="[+]?[0-9]{10,15}" className={input} /></label>
      {writer && <label>UPI ID for payments<input name="upi" required placeholder="name@bank" maxLength={100} className={input} /></label>}
      <div className="sm:col-span-2 rounded-xl bg-[#EAF3ED] p-4 text-[#235037]">
        {amounts.total > 0 ? <>
          <div className="flex justify-between"><span>{!job && writer ? 'Maximum total' : 'Total'} incl. {formatPrice(amounts.fee)} fee</span><strong>{formatPrice(amounts.total)}</strong></div>
          <p className="mt-1 font-normal">{formatPrice(amounts.advance)} advance · {formatPrice(amounts.balance)} after completion</p>
        </> : 'Enter pages and a rate to preview the total.'}
        <p className="mt-2 text-xs font-normal">Both phone numbers are shared on acceptance. The student pays the writer directly. The writer remits the 2% commission manually. Keep contact details out of public text.</p>
      </div>
      {error && <p role="alert" className="text-red-800 sm:col-span-2">{error}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>{job ? 'Send reply' : writer ? 'Publish offer' : 'Post request'}</Button>
      </div>
    </form>
  </Modal>;
}
