import api from './api';

export const terms = {
  split: '50% advance · 50% after completion',
  advance: '100% advance',
  after: '100% after completion',
};
export type Terms = keyof typeof terms;
export type Kind = 'offer' | 'request';
export const stages = {
  open: 'Open', pending: 'Awaiting approval', advance: 'Advance due',
  advance_reported: 'Verify advance', working: 'Pending completion',
  delivered: 'Pending client confirmation', client_confirmed: 'Pending writer confirmation',
  balance: 'Final payment due', balance_reported: 'Verify final payment', done: 'Completed',
};
export interface Job {
  id: number; revision: number; kind: Kind; subject: string; category: string; details: string;
  pages: number; rate: number; drawings: number; terms: Terms; hours: number; deadline: number;
  state: keyof typeof stages; booked_pages: number | null; booked_drawings: number | null;
  brief: string | null; mine: boolean; writer: boolean; owner_name: string;
  partner_name: string | null; contact?: string; upi?: string; uri?: string;
  commission_received: number | null;
  fee: number; total: number; advance: number; balance: number;
}

export function quote(pages: number, rate: number, plan: Terms) {
  const base = pages * rate;
  const fee = Math.round(base * 2 / 100);
  const total = base + fee;
  const advance = plan === 'split' ? Math.floor(total / 2) : plan === 'advance' ? total : 0;
  return { fee, total, advance, balance: total - advance };
}

const config = () => ({ headers: { Authorization: 'Bearer ' + localStorage.getItem('campus_token') } });
export const loadJobs = () => api.get<Job[]>('/writing', config());
export const submitJob = (path: string, data?: unknown) => api.post('/writing' + path, data, config());
