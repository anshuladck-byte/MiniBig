import { useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bike, Car, Clock, MapPin, Plus, Search, Users } from 'lucide-react';
import { Button } from '../components/common/Button';
import { RideRequestModal } from '../components/rides/RideRequestModal';
import { CreateRideModal } from '../components/rides/CreateRideModal';
import { CampusRide } from '../types';
import { ridesApi, departureLabel, seatLabel } from '../lib/rides';
import { formatPrice } from '../lib/tiffins';
import { explain } from '../lib/api';

export function RidesPage() {
  const [rides, setRides] = useState<CampusRide[]>([]);
  const [params] = useSearchParams();
  const [mine, setMine] = useState(params.get('view') === 'mine');
  const [query, setQuery] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [posting, setPosting] = useState(false);
  const [selected, setSelected] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const sequence = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    try {
      const {data} = await ridesApi.list();
      if (id === sequence.current) {
        setRides(data);
        setLoadError('');
      }
    } catch (e) {
      if (id === sequence.current) setLoadError(explain(e, 'Could not load rides.'));
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 10000);
    window.addEventListener('focus', refresh);
    return () => {
      sequence.current++;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  function close() {
    if (busy) return;
    setPosting(false);
    setSelected(undefined);
    setError('');
  }

  function changeTab(value: boolean) {
    setMine(value);
    setVehicle('');
    setQuery('');
    setNotice('');
    setError('');
  }

  async function run(operation: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await operation();
      setPosting(false);
      setSelected(undefined);
      changeTab(true);
      setNotice(message);
    } catch (e) {
      setError(explain(e, 'Could not update this ride. Please try again.'));
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  const active = rides.find(r => r.id === selected && !r.booked && !r.cancelled && r.available > 0);
  const visible = rides.filter(r => (mine ? r.mine || r.booked : !r.mine && !r.booked && !r.cancelled && r.available > 0)
    && (!vehicle || r.vehicle === vehicle)
    && [r.origin, r.destination, r.driver_name, r.vehicle].join(' ').toLowerCase().includes(query.trim().toLowerCase()));

  return <div className="space-y-5 pb-10 text-[#172B3A]">
    <header className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-[#172B3A] p-6 text-white sm:p-8">
      <div>
        <Car className="mb-3 text-[#C7DFCD]" size={30} aria-hidden="true" />
        <h1 className="text-2xl font-extrabold sm:text-3xl">Campus rides</h1>
        <p className="mt-2 text-sm text-[#E2E9E8]">Find a lift or share the spare seats on your next trip.</p>
      </div>
      <Button icon={<Plus size={16}/>} onClick={() => { setError(''); setPosting(true); }}>Offer a ride</Button>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-1">
        <Button size="sm" aria-pressed={!mine} variant={!mine ? 'navy' : 'ghost'} onClick={() => { changeTab(false); void refresh(); }}>Find a ride</Button>
        <Button size="sm" aria-pressed={mine} variant={mine ? 'navy' : 'ghost'} onClick={() => { changeTab(true); void refresh(); }}>My rides</Button>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        <label className="flex items-center gap-2 rounded-lg border border-[#EDE4D4] bg-white px-3 py-2">
          <Search size={16} /><input className="w-44" aria-label="Search rides" placeholder="Route or driver" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <select aria-label="Filter vehicles" className="rounded-lg border border-[#EDE4D4] bg-white px-3 py-2" value={vehicle} onChange={e => setVehicle(e.target.value)}>
          <option value="">All vehicles</option><option>Bike</option><option value="Scooter">Scooter / Scooty</option><option>Car</option>
        </select>
      </div>
    </div>
    {notice && <p role="status" className="text-sm text-[#235037]">{notice}</p>}
    {loadError && <p role="alert">{loadError} <button className="underline" onClick={() => void refresh()}>Retry</button></p>}
    {!posting && !active && (error || selected !== undefined) && <p role="alert" className="text-sm text-red-800">{error || 'That ride is no longer available.'}</p>}
    {loading ? <p>Loading rides…</p> : !visible.length && !loadError && (
      <div className="rounded-2xl border border-dashed border-[#CEC8B9] bg-white px-6 py-12 text-center">
        <MapPin className="mx-auto mb-3 text-[#347653]" />
        <h2 className="font-bold">{vehicle || query ? 'No matching rides' : mine ? 'No upcoming trips' : 'No rides available yet'}</h2>
        <p className="mt-1 text-sm">{vehicle || query ? 'Try another route or vehicle.' : mine ? 'Your offers and bookings will appear here.' : 'Heading out soon? Offer a ride to other students.'}</p>
      </div>
    )}
    <div className="grid gap-4 xl:grid-cols-2">
      {visible.map(r => {
        const Icon = r.vehicle === 'Car' ? Car : Bike;
        return <article key={r.id} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[#EDE4D4] bg-white p-5 text-sm shadow-subtle">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-[#347653]"><Icon size={20} />{r.vehicle} · {r.mine ? 'Your offer' : r.driver_name}</div>
            <span>{r.price_paise ? <><strong className="text-lg">{formatPrice(r.price_paise)}</strong> / seat</> : 'Free ride'}</span>
          </div>
          <h2 className="break-words text-lg font-bold">{r.origin} → {r.destination}</h2>
          <div className="flex flex-wrap gap-3 text-xs font-semibold">
            <span className="flex items-center gap-2"><Clock size={15} />{departureLabel(r.departure)}</span>
            {r.cancelled ? <span className="text-red-800">Cancelled by driver</span> :
              <span className="flex items-center gap-2"><Users size={15}/>{r.available ? seatLabel(r.available) + ' left' : 'Fully booked'}</span>}
          </div>
          {r.notes && <p className="break-words">{r.notes}</p>}
          {!!r.passengers.length && <div className="space-y-2 rounded-xl bg-[#EAF3ED] p-3">
            <strong>Passengers</strong>
            {r.passengers.map((p, i) => <p key={i}>{p.full_name} · {seatLabel(p.seats)} · <a className="underline" href={'tel:' + p.phone}>{p.phone}</a></p>)}
          </div>}
          {!!r.booked && !!r.driver_phone && <div className="rounded-xl bg-[#EAF3ED] p-3">
            <strong>{seatLabel(r.booked)} booked · {formatPrice(r.booked * r.price_paise)} total</strong>
            <p>Driver · <a className="underline" href={'tel:' + r.driver_phone}>{r.driver_phone}</a></p>
          </div>}
          {!r.cancelled && <div className="mt-auto flex justify-end border-t border-[#EDE4D4] pt-3">
            {mine ? <Button size="sm" variant="secondary" disabled={busy} onClick={() => {
              if (window.confirm(r.mine ? 'Cancel this trip for all passengers?' : 'Release your seats on this ride?')) {
                void run(() => ridesApi.cancel(r), r.mine ? 'Ride cancelled.' : 'Booking cancelled. Seats released.');
              }
            }}>{r.mine ? 'Cancel ride' : 'Cancel booking'}</Button> :
              <Button size="sm" disabled={busy} onClick={() => { setError(''); setSelected(r.id); }}>Book a ride</Button>}
          </div>}
        </article>;
      })}
    </div>
    {posting && <CreateRideModal close={close} error={error} busy={busy} save={data => void run(() => ridesApi.offer(data), 'Ride posted. Other students can now book seats.')} />}
    {active && <RideRequestModal ride={active} close={close} error={error} busy={busy} save={(seats, phone) => void run(() => ridesApi.book(active.id, seats, phone), 'Booking confirmed. Contact the driver to arrange pickup.')} />}
  </div>;
}
