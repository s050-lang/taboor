'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/format';
import OrderSoundAlert from './OrderSoundAlert';
import WaiterCallsPanel from './WaiterCallsPanel';
import OrderCard from './OrderCard';

const ACTIVE = ['pending', 'preparing', 'ready_for_pickup'];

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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [restaurantId, load]);

  useEffect(() => {
    supabase.from('restaurants').select('name').eq('id', restaurantId).maybeSingle().then(({ data }) => setRestaurantName(data?.name || ''));
  }, [restaurantId]);

  async function setStatus(id, status) {
    setBusyId(id);
    setError('');
    const { error } = await supabase.from('orders').update({ status }).eq('id', id);
    if (error) setError('تعذّر تحديث حالة الطلب.');
    else setOrders((list) => list.map((o) => (o.id === id ? { ...o, status } : o)));
    setBusyId(null);
  }

  const flaggedPhones = useMemo(() => {
    const lastOutcomeByPhone = new Map();
    for (const o of orders) {
      const phone = normalizePhone(o.customer_phone);
      if (phone && (o.status === 'no_show' || o.status === 'completed') && !lastOutcomeByPhone.has(phone)) {
        lastOutcomeByPhone.set(phone, o.status);
      }
    }
    const flagged = new Set();
    lastOutcomeByPhone.forEach((status, phone) => { if (status === 'no_show') flagged.add(phone); });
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
        <button onClick={() => setView('active')} className={`rounded-full px-4 py-1.5 ${view === 'active' ? 'bg-pine text-white' : 'bg-white border border-line'}`}>
          الجارية ({active.length})
          {pendingIds.length > 0 && <span className="ms-2 rounded-full bg-saffron px-2 text-ink">{pendingIds.length} جديد</span>}
        </button>
        <button onClick={() => setView('past')} className={`rounded-full px-4 py-1.5 ${view === 'past' ? 'bg-pine text-white' : 'bg-white border border-line'}`}>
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
        {list.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            restaurantName={restaurantName}
            hasNoShowWarning={Boolean(normalizePhone(o.customer_phone) && flaggedPhones.has(normalizePhone(o.customer_phone)))}
            busyId={busyId}
            onSetStatus={setStatus}
          />
        ))}
      </ul>
    </div>
  );
}
