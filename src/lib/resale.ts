import api from './api';

export const categories = ['Calculators', 'Electronics', 'Books', 'Study supplies', 'Cycles', 'Hostel essentials', 'Sports', 'Other'];
export const conditions = ['Like new', 'Good', 'Fair', 'Needs repair'];

interface Product {
  title: string;
  category: string;
  condition: string;
  price: number;
  details: string;
  pickup: string;
}

type Decision = 'accepted' | 'declined' | 'pending';
export interface Item extends Product {
  id: number;
  mine: 0 | 1;
  seller_name: string;
  status: 'available' | 'withdrawn' | 'sold';
  decision: Decision | null;
  contact: string | null;
  requests: { id: number; buyer_name: string; decision: Decision }[];
}

const headers = () => ({ Authorization: 'Bearer ' + localStorage.getItem('campus_token') });

export const resaleApi = {
  list: (signal?: AbortSignal) => api.get<Item[]>('/resale', { headers: headers(), signal }),
  photo: (id: number, signal: AbortSignal) => api.get<Blob>('/resale/' + id + '/photo', {
    headers: headers(), responseType: 'blob', signal,
  }),
  publish: (data: Product & { phone: string; photo: string }) => api.post('/resale', data, { headers: headers() }),
  request: (id: number) => api.post('/resale/' + id + '/request', null, { headers: headers() }),
  decide: (id: number, status: 'accepted' | 'declined') =>
    api.patch('/resale/requests/' + id, { status }, { headers: headers() }),
  close: (id: number, status: 'sold' | 'withdrawn') =>
    api.patch('/resale/' + id, { status }, { headers: headers() }),
};
