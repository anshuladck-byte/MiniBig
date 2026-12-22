import { FormEvent, useEffect, useState } from 'react';
import { Button } from './common/Button';
import { Modal } from './common/Modal';
import { explain } from '../lib/api';
import { maxPhotoSize, readPhoto } from '../lib/listingPhoto';
import { categories, conditions, resaleApi } from '../lib/resale';

const field = 'mt-1.5 w-full rounded-lg border border-campus-sand-border bg-white p-2.5 text-sm font-normal';

interface Props {
  category: string;
  onClose: () => void;
  onPublished: () => void;
}

export function ResaleForm({ category, onClose, onPublished }: Props) {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key)).trim();
    const photo = form.get('photo');
    if (!(photo instanceof File) || !photo.size || photo.size > maxPhotoSize) {
      setError('Choose a photo up to 5 MB.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await resaleApi.publish({
        title: text('title'), category: text('category'), condition: text('condition'),
        price: Number(text('price')), details: text('details'), pickup: text('pickup'),
        phone: text('phone'), photo: await readPhoto(photo),
      });
      onPublished();
    } catch (error) {
      setError(explain(error, 'Could not post your item. Check the photo and try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal isOpen title="Sell an item" onClose={() => { if (!busy) onClose(); }}
      subtitle="Keep your contact details out of the photo and description.">
      <form onSubmit={publish} className="space-y-4 text-sm font-semibold">
        <label className="block">Item name
          <input name="title" placeholder="e.g. Casio fx-991ES Plus" required minLength={2} maxLength={80} className={field} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Category
            <select className={field} name="category" required defaultValue={category}>
              <option value="" disabled>Choose a category</option>
              {categories.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>Condition
            <select className={field} name="condition" required defaultValue="">
              <option value="" disabled>Choose condition</option>
              {conditions.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <label className="block">Description
          <textarea className={field} name="details" rows={3} minLength={3} maxLength={600} required
            placeholder="Include the age, working condition, any defects and accessories." />
        </label>
        <label className="block">Item photo <span className="font-normal text-campus-navy/70">· JPEG, PNG or WebP up to 5 MB</span>
          {preview && <img className="mt-2 h-32 w-full rounded-lg object-contain bg-campus-cream-subtle" src={preview} alt="Selected item" />}
          <input className={field} name="photo" type="file" accept="image/jpeg,image/png,image/webp" required
            onChange={e => {
              const file = e.target.files?.[0];
              setPreview('');
              setError('');
              if (file && file.size > maxPhotoSize) {
                e.target.value = '';
                setError('Choose a photo up to 5 MB.');
              } else if (file) setPreview(URL.createObjectURL(file));
            }} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Asking price (₹)
            <input className={field} name="price" type="number" inputMode="numeric" min={1} max={1000000} step={1} required />
          </label>
          <label>Pickup area
            <input className={field} name="pickup" placeholder="e.g. Library entrance" minLength={2} maxLength={80} required />
          </label>
        </div>
        <label className="block">Your phone number
          <input className={field} name="phone" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" required />
          <span className="block mt-1 text-xs font-normal text-campus-navy/75">Only buyers you approve can see this number.</span>
        </label>
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} type="submit">{busy ? 'Publishing…' : 'Post listing'}</Button>
        </div>
      </form>
    </Modal>
  );
}
