import { FormEvent, useState } from 'react';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { cost, Kind, Session, tutoringApi, when } from '../../lib/tutoring';

const field = 'mt-1 block w-full min-w-0 rounded-lg border border-campus-sand-border bg-white p-2.5 font-normal';

interface Props {
  kind: Kind;
  slot?: Session;
  busy: boolean;
  error: string;
  close: () => void;
  save: (action: () => Promise<unknown>, notice: string) => void;
}

export function TutoringForm({ kind, slot, busy, error, close, save }: Props) {
  const [dateError, setDateError] = useState('');
  const offer = kind === 'offer';
  const title = slot ? (offer ? 'Request this session' : 'Offer to tutor')
    : (offer ? 'Offer tutoring' : 'Request a tutor');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key)).trim();
    const phone = text('phone');
    if (slot) {
      save(() => tutoringApi.reply(slot, text('note'), phone), 'Reply sent for approval.');
      return;
    }
    const starts = Date.parse(text('starts') + ':00+05:30') / 1000;
    if (!Number.isFinite(starts) || starts <= Date.now() / 1000) {
      setDateError('Choose a future start time in India.');
      return;
    }
    setDateError('');
    save(() => tutoringApi.publish({
      kind, starts, phone, subject: text('subject'), details: text('details'),
      mode: text('mode') === 'Online' ? 'Online' : 'On campus',
      minutes: Number(text('minutes')), price: Number(text('price')),
    }), offer ? 'Tutoring session published.' : 'Tutor request published.');
  }

  return (
    <Modal isOpen title={title} onClose={close} subtitle="One session for two students. Keep phone numbers out of the description.">
      <form onSubmit={submit} className="space-y-4 text-sm font-semibold">
        {slot ? <>
          <div className="break-words rounded-xl bg-campus-cream-subtle p-4">
            <p>{slot.subject} · {slot.owner_name}</p>
            <p className="mt-1 font-normal">{when(slot.starts)} · {slot.minutes} min</p>
            <p className="mt-1">{slot.mode} · {cost(slot.price)}</p>
          </div>
          <label className="block">{offer ? 'What would you like to practise?' : 'How can you help?'}
            <textarea className={field} name="note" rows={3} required minLength={3} maxLength={500} />
          </label>
        </> : <>
          <label className="block">Subject or topic
            <input name="subject" className={field} required minLength={2} maxLength={80} placeholder="e.g. Engineering maths · Integration" />
          </label>
          <label className="block">{offer ? 'What will you teach?' : 'What would you like help with?'}
            <textarea className={field} name="details" required rows={3} minLength={3} maxLength={500}
              placeholder="Mention the semester, topics and level of experience." />
          </label>
          <label className="block">Date and start time (IST)
            <input name="starts" type="datetime-local" required className={field} onChange={() => setDateError('')} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>Duration
              <select className={field} name="minutes" defaultValue="60">
                {[30, 45, 60, 90, 120].map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}
              </select>
            </label>
            <label>Location
              <select className={field} name="mode"><option>On campus</option><option>Online</option></select>
            </label>
          </div>
          <label className="block">{offer ? 'Fee' : 'Budget'} for the session (₹)
            <input type="number" name="price" className={field} min={0} max={100000} step={1} required placeholder="0 for free" />
            <span className="mt-1 block text-xs font-normal">Enter 0 for a free session. Arrange any payment directly.</span>
          </label>
        </>}
        <label className="block">Your phone number
          <input type="tel" name="phone" className={field} required autoComplete="tel" pattern="[+]?[0-9]{10,15}" />
          <span className="mt-1 block text-xs font-normal">Both numbers are shared only when the post owner accepts the booking.</span>
        </label>
        {(dateError || error) && <p role="alert" className="text-red-800">{dateError || error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : slot ? 'Send reply' : 'Publish'}</Button>
        </div>
      </form>
    </Modal>
  );
}
