import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bike, BookOpen, Calculator, Headphones, LampDesk, MapPin, Package, PencilRuler, Phone, Plus, RefreshCw, Search, ShoppingBag, Trophy } from 'lucide-react';
import { Button } from '../components/common/Button';
import { ListingPhoto } from '../components/common/ListingPhoto';
import { Modal } from '../components/common/Modal';
import { ResaleForm } from '../components/ResaleForm';
import { explain } from '../lib/api';
import { categories, Item, resaleApi } from '../lib/resale';

const icons = [Calculator, Headphones, BookOpen, PencilRuler, Bike, LampDesk, Trophy, Package];
const tabs = { browse: 'Browse', mine: 'My listings', requests: 'My requests' };
const price = (item: Item) => '₹' + item.price.toLocaleString('en-IN');
const pending = (item: Item) => item.requests.filter(request => request.decision === 'pending').length;
const field = 'rounded-lg border border-campus-sand-border bg-white px-3 py-2 text-sm';

function label(item: Item) {
  if (item.status !== 'available') return item.status === 'sold' ? 'Sold' : 'Withdrawn';
  if (item.mine && pending(item)) return pending(item) + ' pending';
  if (item.contact) return 'Contact seller';
  if (item.decision === 'pending') return 'Requested';
  if (item.decision === 'declined') return 'Declined';
  return item.condition;
}

export function ResalePage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const tab = view === 'mine' || view === 'requests' ? view : 'browse';
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [order, setOrder] = useState('new');
  const [posting, setPosting] = useState(false);
  const [selected, setSelected] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [limit, setLimit] = useState(12);
  const item = items.find(entry => entry.id === selected);
  const reload = () => setRefresh(value => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    resaleApi.list(signal).then(({ data }) => {
      if (signal.aborted) return;
      setItems(data);
      setSelected(id => data.some(entry => entry.id === id) ? id : undefined);
      setError('');
    }).catch(error => {
      if (!signal.aborted) {
        setItems([]);
        setSelected(undefined);
        setError(explain(error, 'Could not load listings. Please refresh.'));
      }
    }).finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    const update = () => {
      if (!document.hidden && !posting && !busy && !loading) reload();
    };
    const timer = window.setInterval(update, 30000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [posting, busy, loading]);

  function clearFilters() {
    setCategory('');
    setSearch('');
    setOrder('new');
    setLimit(12);
  }

  function switchTab(next: string) {
    setParams(next === 'browse' ? {} : { view: next });
    clearFilters();
    setNotice('');
    reload();
  }

  async function act(action: () => Promise<unknown>, message: string, confirmation?: string) {
    if (busy || (confirmation && !window.confirm(confirmation))) return;
    setBusy(true);
    setNotice('');
    try {
      await action();
      setNotice(message);
    } catch (error) {
      setNotice(explain(error, 'Could not confirm this change. Please check the latest status.'));
    } finally {
      setSelected(undefined);
      setBusy(false);
      reload();
    }
  }

  const available = items.filter(entry => entry.status === 'available' && !entry.mine);
  const source = tab === 'browse' ? available : items.filter(entry => tab === 'mine' ? entry.mine : entry.decision);
  const filtered = source.filter(entry => (tab !== 'browse' || !category || entry.category === category)
    && [entry.title, entry.category, entry.details, entry.pickup].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  if (order !== 'new') filtered.sort((a, b) => (a.price - b.price) * (order === 'low' ? 1 : -1));
  const waiting = items.reduce((sum, entry) => sum + pending(entry), 0);

  return (
    <div className="space-y-5 text-campus-navy">
      <header className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-campus-navy p-6 text-white sm:p-8">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#ffdc97]">
            <ShoppingBag size={17} aria-hidden="true" /> Student marketplace
          </p>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Second-hand market</h1>
          <p className="mt-2 text-sm text-campus-mist">Buy and sell calculators, electronics, books and more on campus.</p>
        </div>
        <Button variant="secondary" icon={<Plus size={17} />} onClick={() => setPosting(true)}>Sell an item</Button>
      </header>
      <nav aria-label="Second-hand market" className="flex flex-wrap items-center gap-1">
        {Object.entries(tabs).map(([id, name]) => (
          <Button size="sm" key={id} variant={id === tab ? 'navy' : 'ghost'} aria-pressed={id === tab} onClick={() => switchTab(id)}>
            {name}{id === 'mine' && waiting > 0 ? ' (' + waiting + ')' : ''}
          </Button>
        ))}
        <Button className="ml-auto" variant="ghost" size="sm" disabled={loading} onClick={reload}
          icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />}>Refresh</Button>
      </nav>
      {tab === 'browse' && (
        <div className="grid grid-cols-4 gap-2 xl:grid-cols-8">
          {categories.map((name, i) => {
            const Icon = icons[i];
            return <button key={name} className="flex flex-col items-center justify-center gap-2 rounded-xl border border-campus-sand bg-white px-1 py-3 text-xs font-semibold hover:border-campus-green aria-pressed:border-campus-green aria-pressed:bg-campus-green-subtle"
              aria-pressed={category === name} onClick={() => { setCategory(name === category ? '' : name); setLimit(12); }}>
              <Icon size={21} className="text-campus-green" aria-hidden="true" />
              <span className="break-words max-w-full">{name}</span>
            </button>;
          })}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <label className={field + ' flex min-w-40 flex-1 items-center gap-2 focus-within:ring-2 focus-within:ring-campus-green'}>
          <Search size={16} className="shrink-0" />
          <input className="w-full min-w-0 outline-none" type="search" aria-label="Search items" placeholder="Search by item, model or pickup area"
            value={search} onChange={event => { setSearch(event.target.value); setLimit(12); }} />
        </label>
        <select className={field} aria-label="Sort listings" value={order} onChange={event => setOrder(event.target.value)}>
          <option value="new">Newest first</option><option value="low">Lowest price</option><option value="high">Highest price</option>
        </select>
      </div>
      {notice && <p role="status" className="rounded-lg bg-campus-green-subtle px-4 py-3 text-sm text-campus-green-dark">{notice}</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {loading && !items.length && <p role="status">Loading items…</p>}
      {!loading && !error && !filtered.length && (
        <section className="rounded-2xl border border-campus-sand bg-white px-4 py-9 text-center">
          <Package className="mx-auto mb-3 text-campus-green" size={30} aria-hidden="true" />
          <h2 className="font-bold">{search || category ? 'No matching items' : tab === 'mine' ? 'No listings yet'
            : tab === 'requests' ? 'No buyer requests sent' : 'No items for sale yet'}</h2>
          {search || category ? <Button variant="subtle" size="sm" className="mt-3" onClick={clearFilters}>Clear filters</Button>
            : <p className="mt-2 text-sm text-campus-navy/75">{tab === 'requests' ? 'Open a listing and request the seller’s number to see it here.'
              : 'Use Sell an item to post a photo, price and pickup area.'}</p>}
        </section>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.slice(0, limit).map(entry => (
          <button key={entry.id} onClick={() => { setSelected(entry.id); setNotice(''); }}
            className="flex flex-col overflow-hidden rounded-2xl border border-campus-sand bg-white text-left shadow-subtle transition hover:border-campus-green/50 hover:shadow-card">
            {entry.status === 'available' && <ListingPhoto listing={entry} load={resaleApi.photo} fit="contain" />}
            <span className="block w-full min-w-0 space-y-2 p-4">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-lg">{price(entry)}</strong>
                <span className="rounded-full bg-campus-green-subtle px-2.5 py-1 text-xs font-bold text-campus-green-dark">{label(entry)}</span>
              </span>
              <span className="block truncate font-semibold">{entry.title}</span>
              <span className="flex items-center gap-1 text-xs text-campus-navy/70"><MapPin size={14} /><span className="truncate">{entry.pickup}</span></span>
            </span>
          </button>
        ))}
      </div>
      {filtered.length > limit && <Button variant="secondary" onClick={() => setLimit(limit + 12)}>Show more</Button>}
      {posting && <ResaleForm category={category} onClose={() => setPosting(false)} onPublished={() => {
        setPosting(false);
        switchTab('mine');
        setNotice('Your listing is live. Review contact requests here.');
      }} />}
      {item && <Modal isOpen title="Item details" subtitle={item.category + ' · ' + item.condition}
        onClose={() => { if (!busy) setSelected(undefined); }}>
        <div className="space-y-4 break-words text-sm">
          {item.status === 'available' && <ListingPhoto listing={item} load={resaleApi.photo} fit="contain" />}
          <div>
            <p className="text-xl font-extrabold text-campus-green-dark">{price(item)}</p>
            <h2 className="mt-1 text-lg font-bold">{item.title}</h2>
            <p className="mt-1 text-campus-navy/75">{item.seller_name} · Pickup at {item.pickup}</p>
          </div>
          <p className="whitespace-pre-wrap leading-relaxed">{item.details}</p>
          {item.status !== 'available' ? <p className="font-bold">{label(item)} · Listing closed</p> : item.mine ? <>
            <div className="space-y-3 border-y border-campus-sand py-4">
              <h3 className="font-bold">Contact requests</h3>
              {!item.requests.length && <p>No requests yet.</p>}
              {item.requests.map(request => (
                <div key={request.id} className="flex flex-wrap items-center gap-2">
                  <span className="mr-auto">{request.buyer_name}</span>
                  {request.decision === 'pending' ? <>
                    <Button size="sm" disabled={busy} onClick={() => act(() => resaleApi.decide(request.id, 'accepted'),
                      'Number shared with ' + request.buyer_name + '.', 'Share your phone number with ' + request.buyer_name + '?')}>Share number</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => act(() => resaleApi.decide(request.id, 'declined'),
                      'Request declined.', 'Decline this request permanently?')}>Decline</Button>
                  </> : <span>{request.decision === 'accepted' ? 'Number shared' : 'Declined'}</span>}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => act(() => resaleApi.close(item.id, 'sold'), 'Item marked sold.',
                'Mark this item sold? The listing will close permanently and contact access will end.')}>Mark sold</Button>
              <Button variant="secondary" disabled={busy} onClick={() => act(() => resaleApi.close(item.id, 'withdrawn'),
                'Listing withdrawn.', 'Withdraw this listing permanently and end contact access?')}>Withdraw listing</Button>
            </div>
          </> : (
            <div className="rounded-xl bg-campus-cream-subtle p-4">
              {item.contact ? <a className="inline-flex items-center gap-2 font-bold text-campus-green-dark underline" href={'tel:' + item.contact}>
                <Phone size={16} />{item.contact}</a>
                : item.decision ? <p className="font-semibold">{item.decision === 'pending' ? 'Waiting for seller approval' : 'Contact request declined'}</p>
                : <Button disabled={busy} onClick={() => act(() => resaleApi.request(item.id), 'Request sent. Check My requests for the seller’s response.')}>
                  Request seller’s number</Button>}
              <p className="mt-2 text-xs leading-relaxed">The seller sees your name and chooses whether to share their number. Inspect the item and arrange payment directly with the seller.</p>
            </div>
          )}
        </div>
      </Modal>}
    </div>
  );
}
