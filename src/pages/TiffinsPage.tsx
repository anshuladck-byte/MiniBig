import { useSearchParams } from 'react-router-dom';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Camera, MapPin, Phone, Plus, Utensils } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { TiffinListingForm, tiffinInput } from '../components/tiffins/TiffinListingForm';
import { formatPrice, TiffinInterest, TiffinListing, tiffinError, tiffinsApi } from '../lib/tiffins';
import { QRCodeSVG } from 'qrcode.react';

const tabs = [
  { id: 'browse', label: 'Browse meals' },
  { id: 'listings', label: 'My listings' },
  { id: 'requests', label: 'Contact requests' },
] as const;
type Tab = (typeof tabs)[number]['id'];
type ListingAction = { kind: 'request' | 'close'; listing: TiffinListing };

function MealPhoto({ listing }: { listing: TiffinListing }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    tiffinsApi.photo(listing.id, controller.signal).then(({ data }) => {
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
  }, [listing.id]);

  return url ? (
    <img src={url} alt={`Meal photo for ${listing.title}`} className="aspect-[16/10] w-full bg-[#EAF3ED] object-cover" />
  ) : (
    <div className="flex aspect-[16/10] items-center justify-center gap-2 bg-[#EAF3ED] text-sm text-[#235037]">
      <Camera aria-hidden="true" className="h-5 w-5" /> {failed ? 'Photo unavailable' : 'Loading photo…'}
    </div>
  );
}

export function TiffinsPage() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get('view') === 'requests' ? 'requests' : 'browse');
  const [listings, setListings] = useState<TiffinListing[]>([]);
  const [interests, setInterests] = useState<TiffinInterest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [posting, setPosting] = useState(false);
  const [payment, setPayment] = useState<{id: number; uri: string; upi: string; amount: number; reference: string}>();
  const [action, setAction] = useState<ListingAction>();
  const [busy, setBusy] = useState(false);
  const refreshSequence = useRef(0);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const sequence = ++refreshSequence.current;
    const isCurrent = () => !signal?.aborted && sequence === refreshSequence.current;
    setLoadError('');
    try {
      const [meals, requests] = await Promise.all([tiffinsApi.listings(signal), tiffinsApi.interests(signal)]);
      if (isCurrent()) {
        setListings(meals.data);
        setInterests(requests.data);
      }
    } catch (error) {
      if (isCurrent()) setLoadError(tiffinError(error, 'Could not load the tiffin marketplace.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const refreshVisible = () => {
      if (!document.hidden) void refresh(controller.signal);
    };
    const timer = window.setInterval(refreshVisible, 10000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [refresh]);

  async function update(operation: () => Promise<unknown>, message: string, nextTab?: Tab) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await operation();
      setPayment(undefined);
      setAction(undefined);
      setNotice(message);
      if (nextTab) setTab(nextTab);
      await refresh();
    } catch (error) {
      setActionError(tiffinError(error, 'Could not complete that action. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  function submitInterest(event: FormEvent<HTMLFormElement>, listing: TiffinListing) {
    event.preventDefault();
    const phone = String(new FormData(event.currentTarget).get('phone'));
    void update(() => tiffinsApi.request(listing.id, phone), 'Request sent to the seller.', 'requests');
  }

  async function pay(interest: TiffinInterest) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      const { data } = await tiffinsApi.checkout(interest.id);
      setPayment({ id: interest.id, ...data });
    } catch (error) {
      setActionError(tiffinError(error, 'Checkout unavailable. If you paid, check payment before retrying.'));
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  function report(id: number) {
    if (window.confirm('Did your UPI app show a successful payment for this order?')) {
      void update(() => tiffinsApi.report(id), 'Seller notified. Refresh Contact requests after they confirm receipt.');
    }
  }

  function openAction(nextAction: ListingAction) {
    setActionError('');
    setAction(nextAction);
  }

  const shownListings = listings.filter((listing) => tab === 'listings' ? listing.is_owner : listing.active);
  const sentByListing = new Map(interests.filter((interest) => !interest.incoming).map((interest) => [interest.listing_id, interest]));
  const pending = interests.filter((interest) => interest.incoming && interest.status === 'pending').length;
  const shownRequests = [...interests].sort((left, right) =>
    Number(right.incoming && right.status === 'pending') - Number(left.incoming && left.status === 'pending'),
  );

  return (
    <div className="space-y-6 pb-12">
      <header className="flex flex-col justify-between gap-6 rounded-2xl bg-[#172B3A] px-6 py-7 text-white sm:flex-row sm:items-center sm:px-8">
        <div>
          <div aria-hidden="true" className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-[#DDE9D9]">
            <Utensils className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Home-cooked tiffins</h1>
          <p className="mt-2 text-sm text-[#E2E9E8]">Find a meal from a fellow student or list a tiffin of your own.</p>
        </div>
        <Button type="button" size="lg" className="self-start sm:self-center" onClick={() => setPosting(true)} icon={<Plus className="h-5 w-5" />}>
          Post a tiffin
        </Button>
      </header>

      <nav className="flex flex-wrap items-center gap-2 border-b border-[#EDE4D4] pb-3" aria-label="Tiffin marketplace views">
        {tabs.map(({ id, label }) => (
          <Button key={id} type="button" size="sm" aria-pressed={tab === id} variant={tab === id ? 'navy' : 'ghost'} onClick={() => {
            setTab(id);
            setActionError('');
            setNotice('');
            void refresh();
          }}>
            {label}{id === 'requests' && pending > 0 ? ` (${pending})` : ''}
          </Button>
        ))}
      </nav>

      {notice && <p role="status" className="rounded-lg bg-[#EAF3ED] px-4 py-3 text-sm text-[#235037]">{notice}</p>}
      {actionError && !action && !payment && <p role="alert" className="text-sm text-red-800">{actionError}</p>}
      {loadError && (
        <div className="flex items-center gap-3 rounded-xl border border-[#EDE4D4] bg-white p-4">
          <p role="alert" className="text-sm text-red-800">{loadError}</p>
          <Button type="button" size="sm" variant="secondary" onClick={() => void refresh()}>Retry</Button>
        </div>
      )}
      {loading && <p role="status" className="text-sm text-[#172B3A]/75">Loading tiffins…</p>}

      {!loading && tab === 'requests' && (
        <section className="space-y-3" aria-label="Contact requests">
          {!loadError && !shownRequests.length && <EmptyState title="No contact requests yet" detail="Requests you send or receive will appear here." />}
          {shownRequests.map((interest) => (
            <article key={interest.id} className="flex flex-col gap-3 rounded-xl border border-[#EDE4D4] bg-white p-4 shadow-subtle sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-[#172B3A]">{interest.title}</h2>
                <p className="mt-1 text-sm text-[#172B3A]/75">
                  {interest.incoming ? 'From' : 'To'} {interest.contact_name} · {formatPrice(interest.total_price_paise)} · <span className="capitalize">{interest.paid ? 'Paid' : interest.status}</span>
                </p>
                {interest.reference && <p className="mt-1 text-xs">Order {interest.reference}</p>}
                {!!interest.incoming && !!interest.paid && interest.commission_received != null && (
                  <p className="mt-1 text-xs">T-{interest.id} · Commission {interest.commission_received ? 'received' : 'due'} · {formatPrice(interest.commission_paise)}</p>
                )}
                {interest.contact_phone && (
                  <a href={`tel:${interest.contact_phone}`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#235037] underline">
                    <Phone aria-hidden="true" className="h-4 w-4" /> {interest.contact_phone}
                  </a>
                )}
              </div>
              {interest.status === 'accepted' && !interest.paid && (
                <div className="flex flex-wrap items-center gap-2">
                  {interest.reported ? (
                    interest.incoming ? (
                      <Button size="sm" disabled={busy} onClick={() => {
                        if (window.confirm(`Check your bank for ${formatPrice(interest.total_price_paise)} from ${interest.contact_name} for order ${interest.reference}. Confirming shares both phone numbers. Have you received the full payment?`)) {
                          void update(() => tiffinsApi.confirm(interest.id), 'Sold! The listing has been removed. Phone numbers are now shared.');
                        }
                      }}>Confirm receipt</Button>
                    ) : <span className="text-sm">Waiting for seller confirmation. Do not pay again.</span>
                  ) : interest.needs_upi ? (
                    <span className="text-sm">{interest.incoming ? 'Add your UPI ID under My listings.' : 'Waiting for seller UPI ID.'}</span>
                  ) : interest.incoming ? (
                    <span className="text-sm">{interest.active || interest.reference ? 'Waiting for buyer payment' : 'Listing closed'}</span>
                  ) : (
                    <>
                      {interest.active ? (
                        <Button size="sm" disabled={busy} onClick={() => void pay(interest)}>Pay {formatPrice(interest.total_price_paise)}</Button>
                      ) : <span className="text-sm">Listing closed</span>}
                      {interest.reference && <Button size="sm" variant="secondary" disabled={busy} onClick={() => report(interest.id)}>I’ve paid</Button>}
                    </>
                  )}
                </div>
              )}
              {interest.incoming === 1 && interest.status === 'pending' && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void update(() => tiffinsApi.decide(interest.id, 'declined'), 'Request declined.')}>
                    Decline
                  </Button>
                  <Button type="button" size="sm" disabled={busy} onClick={() => void update(() => tiffinsApi.decide(interest.id, 'accepted'), 'Accepted. Contacts stay private until the seller confirms receipt.')}>
                    Accept request
                  </Button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      {!loading && tab !== 'requests' && (
        <section aria-label={tab === 'listings' ? 'My listings' : 'Available meals'}>
          {!loadError && !shownListings.length && (
            tab === 'listings'
              ? <EmptyState title="You haven’t posted a tiffin yet" detail="Use Post a tiffin to list your first meal." />
              : <EmptyState title="No tiffins available yet" detail="Check back for meals or post one of your own." />
          )}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {shownListings.map((listing) => {
              const interest = sentByListing.get(listing.id);
              return (
                <article key={listing.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#EDE4D4] bg-white shadow-subtle">
                  <MealPhoto listing={listing} />
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="break-words font-bold text-[#101311]">{listing.title}</h2>
                      <p className="shrink-0 font-extrabold text-[#347653]">{formatPrice(listing.total_price_paise)} <span className="text-xs font-medium text-[#172B3A]/75">/ box</span></p>
                    </div>
                    <p className="mt-1 text-xs text-[#172B3A]/70">Includes 5% commission</p>
                    <p className="my-3 whitespace-pre-wrap break-words text-sm text-[#172B3A]/90">{listing.menu}</p>
                    <p className="mt-auto flex gap-1.5 break-words text-sm text-[#172B3A]/75"><MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#347653]" />{listing.pickup}</p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE4D4] pt-4">
                      <p className="text-sm font-semibold text-[#172B3A]">{listing.is_owner ? 'Your listing' : listing.seller_name}</p>
                      {!!listing.is_owner && !!listing.active && !!listing.needs_upi && (
                        <Button size="sm" disabled={busy} onClick={() => {
                          const id = window.prompt('Enter your UPI ID without a phone number. Approved buyers will see it. You receive the total and remit the fee manually.')?.trim();
                          if (id && window.confirm(`Receive payments at ${id}? This choice is permanent for this listing.`)) {
                            void update(() => tiffinsApi.setUpi(listing.id, id), 'UPI ID saved.');
                          }
                        }}>Add UPI ID</Button>
                      )}
                      {listing.is_owner ? (
                        listing.active
                          ? <Button type="button" variant="secondary" size="sm" onClick={() => openAction({ kind: 'close', listing })}>Mark unavailable</Button>
                          : <span className="text-sm text-[#172B3A]/70">Unavailable</span>
                      ) : interest ? (
                        <Button type="button" variant="secondary" size="sm" onClick={() => { setTab('requests'); void refresh(); }}>
                          {interest.paid ? 'View contact' : interest.status === 'accepted' ? 'View payment' : interest.status === 'pending' ? 'Request sent' : 'Request declined'}
                        </Button>
                      ) : (
                        <Button type="button" size="sm" onClick={() => openAction({ kind: 'request', listing })}>I’m interested</Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {posting && (
        <TiffinListingForm onClose={() => setPosting(false)} onPublished={() => {
          setPosting(false);
          setTab('listings');
          setNotice('Your tiffin is listed.');
          void refresh();
        }} />
      )}
      {payment && (
        <Modal isOpen onClose={() => { if (!busy) setPayment(undefined); }} title={`Pay ${formatPrice(payment.amount)} by UPI`} maxWidth="sm">
          <div className="space-y-3 text-center text-sm text-[#172B3A]">
            <QRCodeSVG value={payment.uri} size={212} marginSize={4} className="mx-auto" title="Scan to pay the seller" />
            <p className="break-all font-bold">{payment.upi}</p>
            <p>Order {payment.reference}</p>
            <a href={payment.uri} className="inline-block font-semibold text-[#235037] underline">Open UPI app</a>
            <p>Check the recipient and total before paying. After a successful transfer, return here and tap “I’ve paid”. Only pay once.</p>
            <p>Both phone numbers unlock when the seller confirms receipt.</p>
            {actionError && <p role="alert" className="text-red-800">{actionError}</p>}
            <Button disabled={busy} onClick={() => report(payment.id)}>I’ve paid</Button>
          </div>
        </Modal>
      )}
      {action && (
        <Modal isOpen onClose={() => { if (!busy) setAction(undefined); }} title={action.kind === 'request' ? 'Request contact details' : 'Mark tiffin unavailable?'} maxWidth="sm">
          <form className="space-y-4" onSubmit={(event) => {
            if (action.kind === 'request') {
              submitInterest(event, action.listing);
            } else {
              event.preventDefault();
              void update(() => tiffinsApi.close(action.listing.id), 'Your listing is now unavailable.');
            }
          }}>
            {action.kind === 'request' ? (
              <>
                <p className="text-sm text-[#172B3A]/80">
                  {action.listing.title} · {formatPrice(action.listing.total_price_paise)} per box. Pay after the seller accepts. Both phone numbers unlock once the seller confirms receipt.
                </p>
                <label className="block text-sm font-semibold">
                  Your phone number
                  <input name="phone" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" className={tiffinInput} required />
                </label>
              </>
            ) : (
              <p className="text-sm text-[#172B3A]/80">This removes {action.listing.title} from browsing and declines any pending requests.</p>
            )}
            {actionError && <p role="alert" className="text-sm text-red-800">{actionError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={busy} onClick={() => setAction(undefined)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{action.kind === 'request' ? 'Send request' : 'Mark unavailable'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-[#EDE4D4] bg-white px-6 py-10 text-center">
      <Utensils aria-hidden="true" className="mx-auto mb-3 h-6 w-6 text-[#347653]" />
      <h2 className="font-bold text-[#172B3A]">{title}</h2>
      <p className="mt-1 text-sm text-[#172B3A]/75">{detail}</p>
    </div>
  );
}
