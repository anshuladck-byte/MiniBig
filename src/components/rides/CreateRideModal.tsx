import { FormEvent, useState } from 'react';
import { Offer, RideDialog, rideInput } from '../../lib/rides';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export function CreateRideModal({ close, busy, error, save }: RideDialog & { save: (data: Offer) => void }) {
  const [vehicle, setVehicle] = useState<Offer['vehicle']>('Bike');
  const car = vehicle === 'Car';
  const now = new Date();
  const localMin = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,16);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (field: string) => String(form.get(field) ?? '').trim();
    save({
      origin: value('origin'), destination: value('destination'), vehicle,
      capacity: car ? Number(value('capacity')) : 1,
      departure: Math.floor(new Date(value('departure')).getTime() / 1000),
      price_paise: Math.round(Number(value('price')) * 100),
      phone: value('phone'), notes: value('notes'),
    });
  }

  return <Modal isOpen onClose={close} title="Offer a ride" subtitle="Use public landmarks for pickup and drop-off." maxWidth="xl">
    <form onSubmit={submit} className="grid gap-4 text-sm font-semibold sm:grid-cols-2">
      <label>From<input name="origin" className={rideInput} required maxLength={100} placeholder="Pickup landmark" /></label>
      <label>To<input name="destination" className={rideInput} required maxLength={100} placeholder="Drop-off landmark" /></label>
      <label>Vehicle
        <select value={vehicle} onChange={e => setVehicle(e.target.value as Offer['vehicle'])} className={rideInput}>
          <option>Bike</option><option value="Scooter">Scooter / Scooty</option><option>Car</option>
        </select>
      </label>
      <label>Passenger seats
        {car ? <input type="number" name="capacity" className={rideInput} min={1} max={7} defaultValue={3} required />
          : <input className={rideInput + ' bg-stone-100'} value="1" readOnly />}
      </label>
      <label className="min-w-0">Departure (local time)<input type="datetime-local" name="departure" min={localMin} className={rideInput} required /></label>
      <label>Price per seat (₹)<input name="price" className={rideInput} type="number" min={0} step="0.01" max={100000} required placeholder="0 for a free ride" /></label>
      <label className="sm:col-span-2">Your phone number
        <input name="phone" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" className={rideInput} required />
        <span className="text-xs font-normal">Shared only with confirmed passengers.</span>
      </label>
      <label className="sm:col-span-2">Ride notes (optional)
        <textarea name="notes" className={rideInput} rows={2} maxLength={300} placeholder="Meeting point or luggage space. Leave out private details." />
      </label>
      {error && <p role="alert" className="sm:col-span-2 text-red-800">{error}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>Post ride</Button>
      </div>
    </form>
  </Modal>;
}
