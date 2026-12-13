'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import RoleGuard from '@/components/RoleGuard';
import { formatDateTime, formatPrice, STATUS_LABELS } from '@/lib/format';

const BADGE = {
  pending: 'bg-saffron-soft text-ink',
  preparing: 'bg-pine-soft text-pine-dark',
  ready_for_pickup: 'bg-pine text-white',
  completed: 'bg-line text-ink/70',
  cancelled: 'bg-danger/10 text-danger',
};
const ACTIVE = ['pending', 'preparing', 'ready_for_pickup'];

function MyOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('id, order_number, status, total, created_at, restaurants(name, branch_name), order_items(quantity)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false });
    if (error) setError('تعذّر تحميل طلباتك، حاول مرة أخرى.');
    else setOrders(data || []);
    setLoading(false);
  }, [user.id]);

  useEffect(() => {
    load();
    // تحديث لحظي لحالة أي طلب
    const channel = supabase
      .channel(`my-orders-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `customer_id=eq.${user.id}` },
        () => load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user.id, load]);

  const current = orders.filter((o) => ACTIVE.includes(o.status));
  const previous = orders.filter((o) => !ACTIVE.includes(o.status));

  function OrderCard({ o }) {
    const count = o.order_items.reduce((s, i) => s + i.quantity, 0);
    return (
      <li>
        <Link
          href={`/order/${o.id}`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 transition hover:border-pine"
        >
          <div className="min-w-0">
            <p className="font-display text-xl font-bold text-pine" dir="ltr">
              #{o.order_number}
            </p>
            <p className="truncate font-medium">
              {o.restaurants?.name}
              {o.restaurants?.branch_name && ` — ${o.restaurants.branch_name}`}
            </p>
            <p className="text-xs text-ink/60">
              {formatDateTime(o.created_at)} • {count} وجبة • {formatPrice(o.total)}
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${BADGE[o.status]}`}>
            {STATUS_LABELS[o.status]}
          </span>
        </Link>
      </li>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-bold">طلباتي</h1>

      {loading && <p className="py-10 text-center text-ink/60">جاري التحميل...</p>}
      {error && <p className="mt-4 rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}

      {!loading && !error && orders.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-line p-8 text-center">
          <p className="text-ink/60">لم تطلب شيئاً بعد.</p>
          <Link href="/" className="mt-3 inline-block font-medium text-pine underline">
            تصفح المطاعم
          </Link>
        </div>
      )}

      {current.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 font-bold">طلبات جارية</h2>
          <ul className="space-y-3">
            {current.map((o) => (
              <OrderCard key={o.id} o={o} />
            ))}
          </ul>
        </section>
      )}

      {previous.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-bold">طلبات سابقة</h2>
          <ul className="space-y-3">
            {previous.map((o) => (
              <OrderCard key={o.id} o={o} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <RoleGuard roles={['customer', 'restaurant', 'admin']}>
      <MyOrders />
    </RoleGuard>
  );
}
