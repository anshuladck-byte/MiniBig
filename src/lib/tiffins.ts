import { isAxiosError } from 'axios';
import api from './api';

export interface TiffinListing {
  id: number;
  title: string;
  menu: string;
  pickup: string;
  needs_upi: 0 | 1;
  active: 0 | 1;
  is_owner: 0 | 1;
  seller_name: string;
  base_price_paise: number;
  commission_paise: number;
  total_price_paise: number;
}

export interface TiffinInterest {
  id: number;
  listing_id: number;
  title: string;
  status: 'pending' | 'accepted' | 'declined';
  incoming: 0 | 1;
  contact_name: string;
  contact_phone: string | null;
  commission_received: number | null;
  paid: 0 | 1;
  reported: 0 | 1;
  reference: string | null;
  commission_paise: number;
  needs_upi: 0 | 1;
  active: 0 | 1;
  total_price_paise: number;
}

interface ListingInput {
  title: string;
  menu: string;
  pickup: string;
  base_price_paise: number;
  seller_upi_id: string;
  seller_phone: string;
  photo: string;
}

function sessionHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem('campus_token') ?? ''}` };
}

export const tiffinsApi = {
  setUpi: (id: number, seller_upi_id: string) => api.patch(`/tiffins/${id}/upi`, { seller_upi_id }, { headers: sessionHeaders() }),
  report: (id: number) => api.post(`/tiffins/interests/${id}/report`, null, { headers: sessionHeaders() }),
  confirm: (id: number) => api.post(`/tiffins/interests/${id}/confirm`, null, { headers: sessionHeaders() }),
  checkout: (id: number) => api.post<{uri: string; amount: number; upi: string; reference: string}>(
    `/tiffins/interests/${id}/checkout`, null, { headers: sessionHeaders() },
  ),
  listings: (signal?: AbortSignal) => api.get<TiffinListing[]>('/tiffins', { headers: sessionHeaders(), signal }),
  interests: (signal?: AbortSignal) => api.get<TiffinInterest[]>('/tiffins/interests', { headers: sessionHeaders(), signal }),
  photo: (id: number, signal: AbortSignal) => api.get<Blob>(`/tiffins/${id}/photo`, {
    headers: sessionHeaders(), responseType: 'blob', signal,
  }),
  publish: (data: ListingInput) => api.post('/tiffins', data, { headers: sessionHeaders() }),
  request: (id: number, phone: string) => api.put(`/tiffins/${id}/interest`, { buyer_phone: phone }, { headers: sessionHeaders() }),
  decide: (id: number, status: 'accepted' | 'declined') => api.patch(
    `/tiffins/interests/${id}`, { status }, { headers: sessionHeaders() },
  ),
  close: (id: number) => api.post(`/tiffins/${id}/close`, null, { headers: sessionHeaders() }),
};

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2,
});

export const formatPrice = (paise: number) => rupees.format(paise / 100);

export function tiffinError(error: unknown, fallback: string) {
  if (isAxiosError(error) && error.response?.status === 401) {
    return 'Your session has expired. Sign in again to continue.';
  }
  const detail = isAxiosError(error) ? error.response?.data?.detail : undefined;
  return typeof detail === 'string' ? detail : fallback;
}
