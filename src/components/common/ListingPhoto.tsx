import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';

interface Props {
  listing: { id: number; title: string };
  load: (id: number, signal: AbortSignal) => Promise<{ data: Blob }>;
  fit?: 'cover' | 'contain';
}

export function ListingPhoto({ listing, load, fit = 'cover' }: Props) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    load(listing.id, controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) {
        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [listing.id, load]);

  return url ? (
    <img src={url} alt={`Photo of ${listing.title}`} className={'aspect-[4/3] w-full bg-campus-cream-subtle ' + (fit === 'cover' ? 'object-cover' : 'object-contain')} />
  ) : (
    <span className="flex w-full aspect-[4/3] items-center justify-center gap-2 bg-[var(--surface-muted)] text-sm text-campus-muted">
      <Camera aria-hidden="true" className="h-5 w-5" /> {failed ? 'Photo unavailable' : 'Loading photo…'}
    </span>
  );
}
