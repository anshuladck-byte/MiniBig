import api from './api';
import { CampusRide } from '../types';

export type Offer = Pick<CampusRide, 'origin' | 'destination' | 'departure' | 'vehicle' | 'capacity' | 'price_paise' | 'notes'> & { phone: string };
const auth = () => ({ headers: { Authorization: 'Bearer ' + localStorage.getItem('campus_token') } });

export const ridesApi = {
  list: () => api.get<CampusRide[]>('/rides', auth()),
  offer: (data: Offer) => api.post('/rides', data, auth()),
  book: (id: number, seats: number, phone: string) => api.post('/rides/' + id + '/book', { seats, phone }, auth()),
  cancel: (ride: CampusRide) => api.delete('/rides/' + ride.id + (ride.mine ? '' : '/booking'), auth()),
};

export const departureLabel = (timestamp: number) =>
  new Date(timestamp * 1000).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const seatLabel = (count: number) => count + (count === 1 ? ' seat' : ' seats');
export const rideInput = 'mt-1 block w-full min-w-0 rounded-lg border border-[#DCDACE] bg-white px-3 py-2 text-sm font-normal focus:ring-2 focus:ring-[#347653]';
export interface RideDialog {
  busy: boolean;
  error: string;
  close: () => void;
}
