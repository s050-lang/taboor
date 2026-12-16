'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { formatPrice, normalizePhone } from '@/lib/format';
import { getGuestInfo } from '@/lib/guest';
import { submitCustomerOrder } from '@/lib/checkoutOrder';
import CartPanel from '@/components/CartPanel';
import ItemOptionsModal from '@/components/ItemOptionsModal';
import CustomerMenuList from '@/components/CustomerMenuList';
import WaitingListBox from '@/components/WaitingListBox';

export default function RestaurantPage() {
  const { id } = useParams();
  const router = useRouter();
  const { profile } = useAuth();

  const [restaurant, setRestaurant] = useState(null);
  const [items, setItems] = useState([]);
  const [ratingInfo, setRatingInfo] = useState({ avg: null, count: 0 });
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState({});
  const [modalItem, setModalItem] = useState(null);
  const [promo, setPromo] = useState(null);
  const [notes, setNotes] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [customer, setCustomer] = useState({ name: '', phone: '' });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tableParam = params.get('table');
    if (tableParam) setTableNumber(tableParam);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadRestaurantData() {
      setLoading(true);
      const [restaurantRes, menuRes, reviewsRes] = await Promise.all([
        supabase.from('restaurants').select('*').eq('id', id).maybeSingle(),
        supabase
          .from('menu_items')
          .select('*')
          .eq('restaurant_id', id)
          .eq('is_available', true)
          .order('sort_order')
          .order('name'),
        supabase
          .from('orders')
          .select('rating')
          .eq('restaurant_id', id)
          .not('rating', 'is', null),
      ]);

      if (!active) return;

      setRestaurant(restaurantRes.data || null);
      setItems(menuRes.data || []);

      const ratings = (reviewsRes.data || [])
        .map((row) => Number(row.rating))
        .filter((val) => Number.isFinite(val) && val > 0);

      if (ratings.length > 0) {
        const total = ratings.reduce((acc, val) => acc + val, 0);
        setRatingInfo({
          avg: (total / ratings.length).toFixed(1),
          count: ratings.length,
        });
      } else {
        setRatingInfo({ avg: null, count: 0 });
      }

      setLoading(false);
    }

    if (id) loadRestaurantData();

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    const saved = getGuestInfo();
    setCustomer((prev) => ({
      name: prev.name || saved.name || '',
      phone: prev.phone || saved.phone || '',
    }));
  }, []);

  useEffect(() => {
    if (!profile) return;
    setCustomer((prev) => ({
      name: prev.name || profile.full_name || '',
      phone: prev.phone || profile.phone || '',
    }));
  }, [profile]);

  function handleAddClick(item) {
    const hasOptions = Array.isArray(item.options) && item.options.length > 0;
    if (hasOptions) {
      setModalItem(item);
      return;
    }
    addToCart(item.id, 1, '', 0);
  }

  function addToCart(itemId, delta, optionsText = '', extraPrice = 0) {
    setCart((prev) => {
      const current = prev[itemId] || { qty: 0, optionsText: '', extraPrice: 0 };
      const nextQty = Math.min(99, current.qty + delta);
      const nextCart = { ...prev };

      if (nextQty <= 0) {
        delete nextCart[itemId];
      } else {
        nextCart[itemId] = {
          qty: nextQty,
          optionsText: optionsText || current.optionsText,
          extraPrice: optionsText ? extraPrice : current.extraPrice,
        };
      }

      return nextCart;
    });
  }

  const lines = useMemo(() => {
    return items
      .filter((item) => cart[item.id]?.qty > 0)
      .map((item) => {
        const entry = cart[item.id];
        const extraPrice = Number(entry.extraPrice) || 0;
        const unitPrice = Number(item.price) + extraPrice;
        return {
          ...item,
          qty: entry.qty,
          optionsText: entry.optionsText || '',
          extraPrice,
          unitPrice,
        };
      });
  }, [items, cart]);

  const subtotal = useMemo(
    () => lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0),
    [lines]
  );

  const count = useMemo(
    () => lines.reduce((sum, line) => sum + line.qty, 0),
    [lines]
  );

  const grouped = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      const categoryKey = item.category || 'القائمة';
      if (!map.has(categoryKey)) map.set(categoryKey, []);
      map.get(categoryKey).push(item);
    });
    return [...map.entries()];
  }, [items]);

  async function checkout() {
    if (busy) return;
    setError(null);

    const name = customer.name.trim();
    const phone = normalizePhone(customer.phone);

    if (lines.length === 0) {
      setError({ text: 'السلة فارغة. أضف صنفاً أولاً.' });
      return;
    }
    if (name.length < 2) {
      setError({ text: 'اكتب اسمك من فضلك.' });
      return;
    }
    if (!/^05[0-9]{8}$/.test(phone)) {
      setError({ text: 'رقم الجوال غير صحيح. مثال: 0512345678' });
      return;
    }

    setBusy(true);

    try {
      const { data: isBlocked } = await supabase.rpc('check_customer_no_show_block', {
        p_restaurant_id: id,
        p_phone: phone,
      });

      if (isBlocked) {
        setError({
          text: 'تم رفض الطلب تلقائياً لتكرار عدم استلام طلبات سابقة. يرجى مراجعة الفرع.',
        });
        setBusy(false);
        return;
      }

      const cleanTable = tableNumber.trim();
      const finalNotes = [
        cleanTable ? `📍 طاولة رقم: ${cleanTable}` : '',
        notes.trim(),
      ]
        .filter(Boolean)
        .join(' — ');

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
      setError({
        text: /[\u0600-\u06FF]/.test(msg)
          ? msg
          : 'تعذّر إرسال الطلب، حاول مرة أخرى.',
      });
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="py-12 text-center text-ink/60">جاري التحميل...</p>;
  }

  if (!restaurant) {
    return <p className="py-12 text-center text-ink/60">المكان غير موجود.</p>;
  }

  const closed = !restaurant.is_open;
  const prepMins = Number(restaurant.prep_time_minutes) || 15;
  const locationText = [restaurant.address, restaurant.city].filter(Boolean).join('، ') || 'غير محدد';

  const panelProps = {
    restaurantId: id,
    lines,
    subtotal,
    promo,
    setPromo,
    notes,
    setNotes,
    customer,
    setCustomer,
    tableNumber,
    setTableNumber,
    changeQty: (itemId, delta) => addToCart(itemId, delta),
    onCheckout: checkout,
    busy,
    error,
    closed,
  };

  return (
    <div>
      <header className="mb-5 flex items-center gap-4">
        {restaurant.logo_url ? (
          <img
            src={restaurant.logo_url}
            alt={restaurant.name}
            className="h-16 w-16 shrink-0 rounded-xl object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-pine-soft font-display text-2xl text-pine">
            {restaurant.name?.slice(0, 1) || 'ط'}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-ink">
              {restaurant.name}
              {restaurant.branch_name && (
                <span className="text-ink/60"> — {restaurant.branch_name}</span>
              )}
            </h1>

            {ratingInfo.avg && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                ★ {ratingInfo.avg} ({ratingInfo.count})
              </span>
            )}

            <span className="rounded-full bg-pine-soft px-2.5 py-0.5 text-xs font-bold text-pine">
              ⏱️ وقت التحضير المتوقع: ~{prepMins} د
            </span>
          </div>

          <p className="mt-0.5 text-sm text-ink/60">{locationText}</p>
        </div>
      </header>

      {closed && (
        <p className="mb-5 rounded-xl bg-saffron-soft p-4 text-sm text-ink">
          المكان مغلق حالياً. يمكنك تصفح القائمة، وسيتاح الطلب عند الفتح.
        </p>
      )}

      <WaitingListBox restaurant={restaurant} />

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <CustomerMenuList
          grouped={grouped}
          cart={cart}
          closed={closed}
          onAddClick={handleAddClick}
          onAddToCart={addToCart}
        />

        <aside className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-line bg-white p-4">
            <CartPanel {...panelProps} />
          </div>
        </aside>
      </div>

      {count > 0 && !sheetOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper p-3 lg:hidden">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex w-full items-center justify-between rounded-xl bg-pine px-4 py-3 font-bold text-white"
          >
            <span>عرض السلة ({count})</span>
            <span>{formatPrice(subtotal)}</span>
          </button>
        </div>
      )}

      {sheetOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-ink/40 lg:hidden"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="mb-2 text-sm text-ink/60"
            >
              إغلاق
            </button>
            <CartPanel {...panelProps} />
          </div>
        </div>
      )}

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
