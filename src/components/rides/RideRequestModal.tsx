import { useState } from 'react';
import { CampusRide } from '../../types';
import { departureLabel, RideDialog, rideInput, seatLabel } from '../../lib/rides';
import { formatPrice } from '../../lib/tiffins';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

interface Props extends RideDialog {
  ride: CampusRide;
  save: (seats: number, phone: string) => void;
}

export function RideRequestModal({ ride, close, busy, error, save }: Props) {
  const [seats, setCount] = useState(1);
  return <Modal isOpen onClose={close} title="Book a ride" subtitle={ride.driver_name + ' · ' + ride.vehicle} maxWidth="sm">
    <form className="space-y-4 text-sm" onSubmit={e => {
      e.preventDefault();
      save(seats, String(new FormData(e.currentTarget).get('phone')));
    }}>
      <div className="break-words"><strong>{ride.origin} → {ride.destination}</strong><p>{departureLabel(ride.departure)}</p></div>
      <label className="block font-semibold">Passenger seats
        <select className={rideInput} value={seats} onChange={e => setCount(Number(e.target.value))}>
          {seats > ride.available && <option disabled value={seats}>{seatLabel(seats)} no longer available</option>}
          {Array.from({length: ride.available}, (_, i) => <option key={i} value={i+1}>{seatLabel(i+1)}</option>)}
        </select>
      </label>
      <label className="block font-semibold">Your phone number
        <input name="phone" type="tel" pattern="[+]?[0-9]{10,15}" autoComplete="tel" required className={rideInput} />
      </label>
      <p className="flex justify-between rounded-xl bg-[#EAF3ED] p-3 text-[#235037]">
        <span>{seatLabel(seats)} × {formatPrice(ride.price_paise)}</span>
        <strong>Total {formatPrice(ride.price_paise * seats)}</strong>
      </p>
      <p>Booking shares your number with the driver and reveals theirs. Arrange payment directly with the driver.</p>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" disabled={busy} onClick={close} variant="secondary">Cancel</Button>
        <Button type="submit" disabled={busy || seats > ride.available}>Confirm booking</Button>
      </div>
    </form>
  </Modal>;
}
