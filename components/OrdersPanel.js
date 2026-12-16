'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/format';
import OrderCard from './OrderCard';
import OrderSoundAlert from './OrderSoundAlert';

const ACTIVE_STATUSES = ['pending', 'preparing', 'ready_for_pickup'];
const ORDER_TIMEOUT_MS = 120 * 1000; // دقيقتان

export default function OrdersPanel({ restaurantId }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('active'); // 'active' | 'missed' | 'past'
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const expiringIds = useRef(new Set());

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(100);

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

  const handleSetStatus = useCallback(async (id, status) => {
    setBusyId(id);
    setError('');
    const { error } = await supabase.from('orders').update({ status }).eq('id', id);
    if (error) {
      setError('تعذّر تحديث حالة الطلب.');
    } else {
      setOrders((list) => list.map((o) => (o.id === id ? { ...o, status } : o)));
    }
    setBusyId(null);
  }, []);

  // تحويل الطلب تلقائياً إلى "فائت" عند انتهاء الدقيقتين
  const handleOrderTimeout = useCallback(async (id) => {
    if (expiringIds.current.has(id)) return;
    expiringIds.current.add(id);

    const { error } = await supabase
      .from('orders')
      .update({ status: 'missed' })
      .eq('id', id)
      .eq('status', 'pending');

    if (!error) {
      setOrders((list) => list.map((o) => (o.id === id ? { ...o, status: 'missed' } : o)));
    }
  }, []);

  // فحص دوري للطلبات التي تجاوزت دقيقتين حتى لو كان التبويب غير نشط
  useEffect(() => {
    const checkExpired = () => {
      const now = Date.now();
      orders.forEach((o) => {
        if (o.status === 'pending') {
          const createdAt = new Date(o.created_at).getTime();
          if (now - createdAt >= ORDER_TIMEOUT_MS) {
            handleOrderTimeout(o.id);
          }
        }
      });
    };

    checkExpired();
    const interval = setInterval(checkExpired, 2000);
    return () => clearInterval(interval);
  }, [orders, handleOrderTimeout]);

  // تحديد العملاء الذين لديهم سجل عدم استلام سابق
  const noShowPhones = useMemo(() => {
    const phones = new Set();
    orders.forEach((o) => {
      if (o.status === 'no_show' && o.customer_phone) {
        phones.add(normalizePhone(o.customer_phone));
      }
    });
    return phones;
  }, [orders]);

  const active = useMemo(
    () => orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).reverse(),
    [orders]
  );

  const missed = useMemo(
    () => orders.filter((o) => o.status === 'missed'),
    [orders]
  );

  const past = useMemo(
    () => orders.filter((o) => !ACTIVE_STATUSES.includes(o.status) && o.status !== 'missed'),
    [orders]
  );

  const pendingIds = useMemo(
    () => active.filter((o) => o.status === 'pending').map((o) => o.id),
    [active]
  );

  const list = view === 'active' ? active : view === 'missed' ? missed : past;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm font-medium">
        <button
          onClick={() => setView('active')}
          className={`rounded-full px-4 py-1.5 transition ${
            view === 'active' ? 'bg-pine text-white' : 'border border-line bg-white hover:bg-cream/50'
          }`}
        >
          الجارية ({active.length})
          {pendingIds.length > 0 && (
            <span className="ms-2 rounded-full bg-saffron px-2 py-0.5 text-xs font-bold text-ink">
              {pendingIds.length} جديد
            </span>
          )}
        </button>

        <button
          onClick={() => setView('missed')}
          className={`rounded-full px-4 py-1.5 transition ${
            view === 'missed'
              ? 'bg-danger text-white'
              : 'border border-line bg-white text-ink hover:bg-danger/5'
          }`}
        >
          طلبات فائتة
          {missed.length > 0 && (
            <span
              className={`ms-2 rounded-full px-2 py-0.5 text-xs font-bold ${
                view === 'missed' ? 'bg-white text-danger' : 'bg-danger/10 text-danger'
              }`}
            >
              {missed.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setView('past')}
          className={`rounded-full px-4 py-1.5 transition ${
            view === 'past' ? 'bg-pine text-white' : 'border border-line bg-white hover:bg-cream/50'
          }`}
        >
          السابقة ({past.length})
        </button>

        <div className="ms-auto">
          <OrderSoundAlert pendingIds={pendingIds} />
        </div>
      </div>

      {error && <p className="mb-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {loading && <p className="py-8 text-center text-ink/60">جاري التحميل...</p>}

      {!loading && list.length === 0 && (
        <p className="rounded-xl border border-dashed border-line p-8 text-center text-ink/60">
          {view === 'active' && 'لا توجد طلبات جارية. ستظهر الطلبات الجديدة هنا فور وصولها.'}
          {view === 'missed' && 'ممتاز! لا توجد أي طلبات فائتة.'}
          {view === 'past' && 'لا توجد طلبات سابقة.'}
        </p>
      )}

      <ul className="grid gap-4 md:grid-cols-2">
        {list.map((o) => {
          const hasNoShowWarning =
            Boolean(o.customer_phone) && noShowPhones.has(normalizePhone(o.customer_phone));

          return (
            <OrderCard
              key={o.id}
              order={o}
              restaurantName={restaurantName}
              hasNoShowWarning={hasNoShowWarning}
              busyId={busyId}
              onSetStatus={handleSetStatus}
              onTimeout={handleOrderTimeout}
            />
          );
        })}
      </ul>
    </div>
  );
}
