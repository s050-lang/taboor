'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { formatPrice, normalizePhone } from '@/lib/format';
import { getGuestInfo } from '@/lib/guest';
import { submitCustomerOrder } from '@/lib/checkoutOrder';
import CartPanel from '@/components/CartPanel';
import ItemOptionsModal from '@/components/ItemOptionsModal';
import CustomerMenuList from '@/components/CustomerMenuList';
import TableServiceBar from '@/components/TableServiceBar';

export default function RestaurantPage() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTable = searchParams.get('table') || '';
  const { profile } = useAuth();

  const [restaurant, setRestaurant] = useState(null);
  const [items, setItems] = useState([]);
  const [ratingInfo, setRatingInfo] = useState({ avg: null, count: 0 });
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState({});
  const [modalItem, setModalItem] = useState(null);
  const [promo, setPromo] = useState(null);
  const [notes, setNotes] = useState('');
  const [tableNumber, setTableNumber] = useState(urlTable);
  const [customer, setCustomer] = useState({ name: '', phone: '' });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (urlTable) setTableNumber(urlTable);
  }, [urlTable]);

  useEffect(() => {
    async function load() {
      const [r, m, rev] = await Promise.all([
        supabase.from('restaurants').select('*').eq('id', id).maybeSingle(),
        supabase.from('menu_items').select('*').eq('restaurant_id', id).eq('is_available', true).order('sort_order').order('name'),
        supabase.from('orders').select('rating').eq('restaurant_id', id).not('rating', 'is', null),
      ]);
      setRestaurant(r.data);
      setItems(m.data || []);

      const ratings = (rev.data || []).map((x) => Number(x.rating)).filter(Boolean);
      if (ratings.length > 0) {
        const sum = ratings.reduce((a, b) => a + b, 0);
        setRatingInfo({ avg: (sum / ratings.length).toFixed(1), count: ratings.length });
      }
      setLoading(false);
    }
    load();
  }, [id]);

  useEffect(() => {
    const saved = getGuestInfo();
    setCustomer((c) => ({ name: c.name || saved.name, phone: c.phone || saved.phone }));
  }, []);

  useEffect(() => {
    if (!profile) return;
    setCustomer((c) => ({ name: c.name || profile.full_name || '', phone: c.phone || profile.phone || '' }));
  }, [profile]);

  function handleAddClick(item) {
    const hasOptions = Array.isArray(item.options) && item.options.length > 0;
    if (hasOptions) setModalItem(item);
    else addToCart(item.id, 1, '', 0);
  }

  function addToCart(itemId, delta, optionsText = '', extraPrice = 0) {
    setCart((c) => {
      const prev = c[itemId] || { qty: 0, optionsText: '', extraPrice: 0 };
      const nextQty = Math.min(99, prev.qty + delta);
      const next = { ...c };
      if (nextQty <= 0) delete next[itemId];
      else {
        next[itemId] = {
          qty: nextQty,
          optionsText: optionsText || prev.optionsText,
          extraPrice: optionsText ? extraPrice : prev.extraPrice,
        };
      }
      return next;
    });
  }

  const lines = useMemo(
    () =>
      items
        .filter((i) => cart[i.id]?.qty > 0)
        .map((i) => {
          const entry = cart[i.id];
          const unitPrice = Number(i.price) + (Number(entry.extraPrice) || 0);
          return { ...i, qty: entry.qty, optionsText: entry.optionsText || '', extraPrice: Number(entry.extraPrice) || 0, unitPrice };
        }),
    [items, cart]
  );

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const grouped = useMemo(() => {
    const map = new Map();
    items.forEach((i) => {
      const key = i.category || 'القائمة';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(i);
    });
    return [...map.entries()];
  }, [items]);

  async function checkout() {
    if (busy) return;
    setError(null);
    const name = customer.name.trim();
    const phone = normalizePhone(customer.phone);
    if (lines.length === 0) return setError({ text: 'السلة فارغة. أضف صنفاً أولاً.' });
    if (name.length < 2) return setError({ text: 'اكتب اسمك من فضلك.' });
    if (!/^05[0-9]{8}$/.test(phone)) return setError({ text: 'رقم الجوال غير صحيح. مثال: 0512345678' });

    const cleanTable = tableNumber.trim();
    const finalNotes = [cleanTable ? `📍 طاولة رقم: ${cleanTable}` : '', notes.trim()].filter(Boolean).join(' — ');

    setBusy(true);
    try {
      const orderId = await submitCustomerOrder({
        restaurant,
        lines,
        promo,
        notes: finalNotes,
        customer: { name, phone },
      });
      router.push(`/order/${orderId}`);
    } catch (err) {
      const msg = err?.message || '';
      setError({ text: /[\u0600-\u06FF]/.test(msg) ? msg : 'تعذّر إرسال الطلب، حاول مرة أخرى.' });
      setBusy(false);
    }
  }

  if (loading) return <p className="py-12 text-center text-ink/60">جاري التحميل...</p>;
  if (!restaurant) return <p className="py-12 text-center text-ink/60">المكان غير موجود.</p>;

  const closed = !restaurant.is_open;
  const panelProps = {
    restaurantId: id, lines, subtotal, promo, setPromo, notes, setNotes, customer, setCustomer,
    tableNumber, setTableNumber, changeQty: (itemId, d) => addToCart(itemId, d), onCheckout: checkout, busy, error, closed,
  };

  return (
    <div>
      <header className="mb-6 flex items-center gap-4">
        {restaurant.logo_url ? (
          <img src={restaurant.logo_url} alt="" className="h-16 w-16 rounded-xl object-cover" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-pine-soft font-display text-2xl text-pine">
            {restaurant.name.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold">
              {restaurant.name}{restaurant.branch_name && <span className="text-ink/60"> — {restaurant.branch_name}</span>}
            </h1>
            {ratingInfo.avg && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                ★ {ratingInfo.avg} ({ratingInfo.count})
              </span>
            )}
          </div>
          <p className="text-sm text-ink/60">{[restaurant.address, restaurant.city].filter(Boolean).join('، ') || 'غير محدد'}</p>
        </div>
      </header>

      {closed && <p className="mb-6 rounded-xl bg-saffron-soft p-4 text-sm">المكان مغلق حالياً. يمكنك تصفح القائمة، وسيتاح الطلب عند الفتح.</p>}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <CustomerMenuList grouped={grouped} cart={cart} closed={closed} onAddClick={handleAddClick} onAddToCart={addToCart} />
        <aside className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-line bg-white p-4">
            <CartPanel {...panelProps} />
          </div>
        </aside>
      </div>

      {count > 0 && !sheetOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper p-3 lg:hidden">
          <button type="button" onClick={() => setSheetOpen(true)} className="flex w-full items-center justify-between rounded-xl bg-pine px-4 py-3 font-bold text-white">
            <span>عرض السلة ({count})</span>
            <span>{formatPrice(subtotal)}</span>
          </button>
        </div>
      )}

      {sheetOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-ink/40 lg:hidden" onClick={() => setSheetOpen(false)}>
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setSheetOpen(false)} className="mb-2 text-sm text-ink/60">إغلاق</button>
            <CartPanel {...panelProps} />
          </div>
        </div>
      )}

      <TableServiceBar restaurant={restaurant} initialTable={tableNumber} onTableChange={setTableNumber} />

      <ItemOptionsModal
        item={modalItem}
        onClose={() => setModalItem(null)}
        onConfirm={({ optionsText, extraPrice }) => {
          addToCart(modalItem.id, 1, optionsText, extraPrice);
          setModalItem(null);
        }}
      />
    </div>
  );
}
