import { FormEvent, useEffect, useState } from 'react';
import { Camera, Plus } from 'lucide-react';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { formatPrice, tiffinError, tiffinsApi } from '../../lib/tiffins';

export const tiffinInput = 'mt-1.5 block w-full rounded-lg border border-[#EDE4D4] bg-white px-3 py-2.5 text-sm text-[#172B3A] outline-none focus:border-[#347653] focus:ring-1 focus:ring-[#347653]';
const maxPhotoSize = 5 * 1024 * 1024;

function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result).split(',', 2)[1];
      if (data) resolve(data);
      else reject(new Error('Unreadable photo'));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

interface Props {
  onClose: () => void;
  onPublished: () => void;
}

export function TiffinListingForm({ onClose, onPublished }: Props) {
  const [photo, setPhoto] = useState<File>();
  const [preview, setPreview] = useState('');
  const [price, setPrice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pricePaise = Math.round(Number(price) * 100);
  const commission = Math.floor((pricePaise * 5 + 50) / 100);
  const validPrice = /^\d+(?:\.\d{1,2})?$/.test(price) && pricePaise >= 100 && pricePaise <= 100_000;

  useEffect(() => {
    if (!photo) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!photo) {
      setError('Choose a photo of the meal.');
      return;
    }
    if (!validPrice) {
      setError('Enter a price from ₹1 to ₹1,000, with up to two decimal places.');
      return;
    }
    const form = new FormData(event.currentTarget);
    setSaving(true);
    try {
      await tiffinsApi.publish({
        title: String(form.get('title')),
        menu: String(form.get('menu')),
        pickup: String(form.get('pickup')),
        seller_upi_id: String(form.get('upi')),
        seller_phone: String(form.get('phone')),
        base_price_paise: pricePaise,
        photo: await readPhoto(photo),
      });
      onPublished();
    } catch (error) {
      setError(tiffinError(error, 'Could not post your tiffin. Try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen onClose={() => { if (!saving) onClose(); }} title="Post a tiffin" maxWidth="lg">
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">
          Meal photo
          {preview ? (
            <img src={preview} alt="Selected meal photo" className="mt-2 h-36 w-full rounded-lg object-cover" />
          ) : (
            <span className="mt-2 flex h-20 items-center justify-center gap-2 rounded-lg border border-dashed border-[#C7D6CB] bg-[#F4F7F1] text-sm text-[#347653]">
              <Camera aria-hidden="true" className="h-5 w-5" /> Show what’s in the box
            </span>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            className={tiffinInput}
            aria-describedby="tiffin-photo-help"
            onChange={(event) => {
              setError('');
              const file = event.target.files?.[0];
              if (file && file.size > maxPhotoSize) {
                event.target.value = '';
                setPhoto(undefined);
                setError('Choose a photo under 5 MB.');
                return;
              }
              setPhoto(file);
            }}
          />
          <span className="mt-1 block text-xs font-normal text-[#172B3A]/70" id="tiffin-photo-help">JPEG, PNG, or WebP up to 5 MB.</span>
        </label>
        <label className="block text-sm font-semibold">
          Meal name
          <input name="title" className={tiffinInput} minLength={2} maxLength={80} required />
        </label>
        <label className="block text-sm font-semibold">
          What’s in the box?
          <textarea name="menu" className={tiffinInput} rows={3} minLength={2} maxLength={600} required />
          <span className="mt-1 block text-xs font-normal text-[#172B3A]/70">List the dishes and any known allergens.</span>
        </label>
        <label className="block text-sm font-semibold">
          Pickup location and time
          <input name="pickup" className={tiffinInput} minLength={2} maxLength={120} required />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Your price per box (₹)
            <input type="text" inputMode="decimal" className={tiffinInput} value={price} onChange={(event) => setPrice(event.target.value)} required />
          </label>
          <label className="block text-sm font-semibold">
            Your phone number
            <input name="phone" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" className={tiffinInput} required aria-describedby="tiffin-seller-phone-help" />
            <span className="mt-1 block text-xs font-normal text-[#172B3A]/70" id="tiffin-seller-phone-help">Shared once you confirm receipt.</span>
          </label>
        </div>
        <label className="block text-sm font-semibold">
          Your UPI ID
          <input name="upi" placeholder="name@bank" maxLength={100} autoCapitalize="none" className={tiffinInput} required />
          <span className="mt-1 block text-xs font-normal">Approved buyers see this ID. Use one without a phone number. Check it carefully before posting.</span>
        </label>
        <p className="text-sm">You receive the full payment and remit the 5% fee manually.</p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#EAF3ED] px-4 py-3 text-sm text-[#235037]" aria-live="polite">
          <span>Buyer pays <strong>{validPrice ? formatPrice(pricePaise + commission) : '—'}</strong></span>
          <span>Includes 5% commission{validPrice && ` (${formatPrice(commission)})`}</span>
        </div>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving} icon={<Plus className="h-4 w-4" />}>{saving ? 'Posting…' : 'Post tiffin'}</Button>
        </div>
      </form>
    </Modal>
  );
}
