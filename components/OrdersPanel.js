'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatDateTime, formatPrice, normalizePhone, STATUS_LABELS } from '@/lib/format';
import { printCashierReceipt } from '@/lib/printReceipt';
import OrderSoundAlert from './OrderSoundAlert';
import WaiterCallsPanel from './WaiterCallsPanel';

const NEXT_STEP = {
  pending: { to: 'preparing', label: 'بدء التحضير' },
  preparing: { to: 'ready_for_pickup', label: 'جاهز للاستلام' },
  ready_for_pickup: { to: 'completed', label: 'تم التسليم' },
};
const ACTIVE = ['pending', 'preparing', 'ready_for_pickup'];
const NOTIFY = ['preparing', 'ready_for_pickup'];

function toIntlPhone(raw) {
  const digits = normalizePhone(raw || '').replace(/\D/g, '');
  if (/^05\d{8}$/.test(digits)) return `966${digits.slice(1)}`;
  if (/^5\d{8}$/.test(digits)) return `966${digits}`;
  if (/^9665\d{8}$/.test(digits)) return digits;
  if (/^009665\d{8}$/.test(digits)) return digits.slice(2);
  return null;
}

function whatsappMessage(o, restaurantName) {
  const hello = o.customer_name ? `مرحباً ${o.customer_name}،` : 'مرحباً،';
  const shop = restaurantName || 'مطعمنا';
  const num = `#${o.order_number}`;
  if (o.status === 'ready_for_pickup') return `${hello} طلبك رقم ${num} من ${shop} جاهز للاستلام الآن! حياك الله.`;
  return `${hello} طلبك رقم ${num} من ${shop} قيد التحضير الآن، وسنخبرك فور جاهزيته. حياك الله.`;
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20z" />
    </svg>
  );
}

export default function OrdersPanel({ restaurantId }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('active');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [restaurantName, setRestaurantName] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(150);
    if (error) setError('تعذّر تحميل الطلبات.');
    else setOrders(data || []);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    setLoading(true);
    load();
    const channel = supabase
      .channel(`restaurant-orders-${restaurantId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` },
        () => load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [restaurantId, load]);

  useEffect(() => {
    supabase
      .from('restaurants')
      .select('name')
      .eq('id', restaurantId)
      .maybeSingle()
      .then(({ data }) => setRestaurantName(data?.name || ''));
  }, [restaurantId]);

  async function setStatus(id, status) {
    setBusyId(id);
    setError('');
    const { error } = await supabase.from('orders').update({ status }).eq('id', id);
    if (error) setError('تعذّر تحديث حالة الطلب.');
    else setOrders((list) => list.map((o) => (o.id === id ? { ...o, status } : o)));
    setBusyId(null);
  }

  // تحديد أرقام الجوال التي كان آخر طلب منتهٍ لها "لم يستلم الطلب" (no_show)
  const flaggedPhones = useMemo(() => {
    const lastOutcomeByPhone = new Map();
    // orders مرتبة من الأحدث للأقدم، أول طلب منتهٍ نصادفه لكل رقم هو الأحدث
    for (const o of orders) {
      const phone = normalizePhone(o.customer_phone);
      if (!phone) continue;
      if (o.status === 'no_show' || o.status === 'completed') {
        if (!lastOutcomeByPhone.has(phone)) {
          lastOutcomeByPhone.set(phone, o.status);
        }
      }
    }
    const flagged = new Set();
    lastOutcomeByPhone.forEach((status, phone) => {
      if (status === 'no_show') flagged.add(phone);
    });
    return flagged;
  }, [orders]);

  const active = useMemo(() => orders.filter((o) => ACTIVE.includes(o.status)).reverse(), [orders]);
  const past = useMemo(() => orders.filter((o) => !ACTIVE.includes(o.status)), [orders]);
  const list = view === 'active' ? active : past;
  const pendingIds = useMemo(() => orders.filter((o) => o.status === 'pending').map((o) => o.id), [orders]);

  return (
    <div>
      <WaiterCallsPanel restaurantId={restaurantId} />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm font-medium">
        <button
          onClick={() => setView('active')}
          className={`rounded-full px-4 py-1.5 ${view === 'active' ? 'bg-pine text-white' : 'bg-white border border-line'}`}
        >
          الجارية ({active.length})
          {pendingIds.length > 0 && <span className="ms-2 rounded-full bg-saffron px-2 text-ink">{pendingIds.length} جديد</span>}
        </button>
        <button
          onClick={() => setView('past')}
          className={`rounded-full px-4 py-1.5 ${view === 'past' ? 'bg-pine text-white' : 'bg-white border border-line'}`}
        >
          السابقة
        </button>
        <OrderSoundAlert pendingIds={pendingIds} />
      </div>

      {error && <p className="mb-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {loading && <p className="py-8 text-center text-ink/60">جاري التحميل...</p>}
      {!loading && list.length === 0 && (
        <p className="rounded-xl border border-dashed border-line p-8 text-center text-ink/60">
          {view === 'active' ? 'لا توجد طلبات جارية. ستظهر الطلبات الجديدة هنا فور وصولها.' : 'لا توجد طلبات سابقة.'}
        </p>
      )}

      <ul className="grid gap-4 md:grid-cols-2">
        {list.map((o) => {
          const next = NEXT_STEP[o.status];
          const intlPhone = NOTIFY.includes(o.status) ? toIntlPhone(o.customer_phone) : null;
          const cleanPhone = normalizePhone(o.customer_phone);
          const hasNoShowWarning = cleanPhone && flaggedPhones.has(cleanPhone) && ACTIVE.includes(o.status);

          return (
            <li
              key={o.id}
              className={`rounded-2xl bg-white p-4 ${o.status === 'pending' ? 'border-2 border-saffron' : 'border border-line'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-2xl font-bold text-pine" dir="ltr">#{o.order_number}</p>
                  <p className="text-xs text-ink/60">{formatDateTime(o.created_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => printCashierReceipt(o, restaurantName)}
                    className="rounded-full border border-line bg-cream/60 px-3 py-1 text-xs font-bold text-ink hover:bg-cream"
                  >
                    🖨️ طباعة
                  </button>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${o.status === 'no_show' ? 'bg-danger/15 text-danger font-bold' : 'bg-pine-soft text-pine'}`}>
                    {STATUS_LABELS[o.status] || o.status}
                  </span>
                </div>
              </div>

              {hasNoShowWarning && (
                <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-bold text-danger">
                  <span>⚠️</span>
                  <span>لم يستلم الطلب السابق</span>
                </div>
              )}

              <p className="mt-2 text-sm">
                {o.customer_name || 'عميل'}{' '}
                {o.customer_phone && (
                  <a href={`tel:${o.customer_phone}`} className="text-pine underline" dir="ltr">{o.customer_phone}</a>
                )}
              </p>

              <ul className="mt-3 divide-y divide-line text-sm">
                {(o.order_items || []).map((it) => (
                  <li key={it.id} className="py-1.5">
                    <div className="flex justify-between">
                      <span>{it.quantity} × {it.item_name}</span>
                      <span className="text-ink/60">{formatPrice(it.line_total)}</span>
                    </div>
                    {it.selected_options && <p className="text-xs font-medium text-pine">+ {it.selected_options}</p>}
                  </li>
                ))}
              </ul>

              {Number(o.discount_amount) > 0 && (
                <p className="mt-2 flex justify-between text-xs font-bold text-emerald-700">
                  <span>كوبون خصم ({o.promo_code})</span>
                  <span>- {formatPrice(o.discount_amount)}</span>
                </p>
              )}

              {o.notes && <p className="mt-2 rounded-lg bg-saffron-soft p-2 text-sm">ملاحظة: {o.notes}</p>}

              {o.rating && (
                <div className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                  <strong>تقييم العميل:</strong> {'★'.repeat(o.rating)}
                  {o.review_comment && ` — "${o.review_comment}"`}
                </div>
              )}

              <p className="mt-3 flex justify-between font-bold">
                <span>الإجمالي (نقداً عند الاستلام)</span>
                <span>{formatPrice(o.total)}</span>
              </p>

              {intlPhone && (
                <a
                  href={'https://wa.me' + '/' + intlPhone + '?text=' + encodeURIComponent(whatsappMessage(o, restaurantName))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-4 flex items-center justify-center gap-2 rounded-xl py-2.5 font-bold transition ${
                    o.status === 'ready_for_pickup'
                      ? 'bg-[#1EA952] text-white hover:bg-[#178f44]'
: 'border border-[#1EA952] bg-white text-[#178f44] hover:bg-[#E8F7EE]'
}`}
>

إشعار واتساب للعميل

)}
{next && (

<button
onClick={() => setStatus(o.id, next.to)}
disabled={busyId === o.id}
className="flex-1 rounded-xl bg-pine py-2.5 font-bold text-white hover:bg-pine-dark disabled:opacity-60"
>
{next.label}

{o.status === 'ready_for_pickup' ? (
<button
onClick={() => window.confirm('تأكيد أن العميل لم يستلم هذا الطلب؟') && setStatus(o.id, 'no_show')}
disabled={busyId === o.id}
className="rounded-xl border border-danger/40 bg-danger/5 px-3.5 text-xs font-bold text-danger hover:bg-danger/15 disabled:opacity-60"
>
⚠️ لم يستلم الطلب

) : (
<button
onClick={() => window.confirm('إلغاء هذا الطلب؟') && setStatus(o.id, 'cancelled')}
disabled={busyId === o.id}
className="rounded-xl border border-danger/40 px-4 text-sm text-danger hover:bg-danger/10 disabled:opacity-60"
>
إلغاء

)}

)}

);
})}


);
}
