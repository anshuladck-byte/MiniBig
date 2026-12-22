import api from './api';

export type Kind = 'offer' | 'request';
export interface Session {
  id: number;
  revision: number;
  kind: Kind;
  subject: string;
  details: string;
  mode: 'Online' | 'On campus';
  starts: number;
  minutes: number;
  price: number;
  mine: 0 | 1;
  owner_name: string;
  partner_name: string | null;
  contact: string | null;
  note: string | null;
  state: 'open' | 'pending' | 'booked' | 'owner_done' | 'partner_done' | 'done' | 'cancelled' | 'expired';
}

const auth = () => ({ headers: { Authorization: 'Bearer ' + localStorage.getItem('campus_token') } });
export type Action = 'accept' | 'decline' | 'withdraw' | 'complete' | 'cancel';

export const tutoringApi = {
  list: () => api.get<Session[]>('/tutoring', auth()),
  publish: (data: Pick<Session, 'kind' | 'subject' | 'details' | 'mode' | 'starts' | 'minutes' | 'price'> & {phone: string}) =>
    api.post('/tutoring', data, auth()),
  reply: (slot: Session, note: string, phone: string) =>
    api.post('/tutoring/' + slot.id + '/' + slot.revision + '/reply', { note, phone }, auth()),
  act: (slot: Session, action: Action) =>
    api.post('/tutoring/' + slot.id + '/' + slot.revision + '/' + action, null, auth()),
};

export const when = (starts: number) => new Date(starts * 1000).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  hour: 'numeric', minute: '2-digit',
}) + ' IST';

export const cost = (price: number) => price ? '₹' + price.toLocaleString('en-IN') + ' / session' : 'Free';
export const confirmed = (s: Session) => s.state === (s.mine ? 'owner_done' : 'partner_done');

export function sessionStatus(s: Session) {
  switch (s.state) {
    case 'open': return 'Open';
    case 'pending': return s.mine ? 'Review reply' : 'Awaiting approval';
    case 'booked': return 'Booked · ' + when(s.starts);
    case 'owner_done': case 'partner_done': return confirmed(s) ? 'Awaiting confirmation' : 'Confirm completion';
    case 'cancelled': return 'Cancelled';
    case 'expired': return 'Expired';
    case 'done': return 'Completed';
  }
}
