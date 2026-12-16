'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { formatPrice, ORDER_STEPS } from '@/lib/format';
import ReorderButton from '@/components/ReorderButton';
import OrderRatingBox from '@/components/OrderRatingBox';
import OrderTableServiceBox from '@/components/OrderTableServiceBox';
import OrderLiveStatusCard from '@/components/OrderLiveStatusCard';

const CANCELLABLE = ['pending'];

export default function OrderPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  async function fetchOrder() {
    const { data } = await supabase
      .from('orders')
      .select('*, restaurants(name, branch_name, address, city, service_options, prep_time_minutes), order_items(*)')
      .eq('id', id)
      .maybeSingle();
    setOrder(data);
    setLoading(false);
  }

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(`/login?next=/order/${id}`);
      return;
    }
    fetchOrder();
    const channel = supabase
      .channel(`order-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` },
        (payload) => setOrder((o) => (o ? { ...o, ...payload.new } : o))
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user, authLoading, router]);

  async function cancelOrder() {
    if (!window.confirm(`هل أنت متأكد من إلغاء الطلب #${order.order_number}؟`)) return;
    setCancelling(true);
    setCancelError('');
    const { error } = await supabase.rpc('cancel_my_order', { p_order_id: id });
    setCancelling(false);
    if (error) {
      setCancelError(/[\u0600-\u06FF]/.test(error.message) ? error.message : 'تعذّر إلغاء الطلب.');
      fetchOrder();
      return;
    }
    setOrder((o) => (o ? { ...o, status: 'cancelled' } : o));
  }

  if (loading || authLoading) return <p className="py-12 text-center text-ink/60">جاري التحميل...</p>;
  if (!order) return <p className="py-12 text-center text-ink/60">الطلب غير موجود.</p>;

  const r = order.restaurants;
  const cancelled = order.status === 'cancelled';
  const missed = order.status === 'missed';
  const isInactive = cancelled || missed;

  const normalizedStatus = order.status === 'ready_for_pickup' ? 'preparing' : order.status;
  const currentIndex = ORDER_STEPS.findIndex((s) => s.key === normalizedStatus);
  const canCancel = CANCELLABLE.includes(order.status);
  const tableMatch = order.notes?.match(/طاولة رقم:\s*([^\s—]+)/);
  const detectedTable = tableMatch ? tableMatch[1] : '';

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm text-ink/60">رقم الطلب</p>
      <h1 className="font-display text-5xl font-bold text-pine" dir="ltr">
        #{order.order_number}
      </h1>
      <p className="mt-2 text-ink/70">
        {r?.name}
        {r?.branch_name && ` — ${r.branch_name}`}
      </p>

      <OrderLiveStatusCard
        order={order}
        onConfirmed={(onTime) =>
          setOrder((o) => (o ? { ...o, status: 'completed', delivered_on_time: onTime } : o))
        }
        onMissed={() => setOrder((o) => (o ? { ...o, status: 'missed' } : o))}
      />

      {cancelled ? (
        <p className="mt-6 rounded-xl bg-danger/10 p-4 font-medium text-danger">تم إلغاء هذا الطلب.</p>
      ) : missed ? null : (
        <ol className="mt-6 space-y-0">
          {ORDER_STEPS.map((step, i) => {
            const done = i < currentIndex || order.status === 'completed';
            const active = i === currentIndex && order.status !== 'completed';
            return (
              <li key={step.key} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${
                      done
                        ? 'bg-pine text-white'
                        : active
                        ? 'bg-saffron text-ink'
                        : 'bg-line text-ink/40'
                    }`}
                  >
                    {done ? '✓' : ''}
                  </span>
                  {i < ORDER_STEPS.length - 1 && (
                    <span
                      className={`w-0.5 flex-1 ${done ? 'bg-pine' : 'bg-line'}`}
                      style={{ minHeight: '2rem' }}
                    />
                  )}
                </div>
                <div className="pb-5">
                  <p className={`font-bold ${active || done ? '' : 'text-ink/40'}`}>{step.label}</p>
                  {active && <p className="text-xs text-ink/60">{step.hint}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <OrderRatingBox order={order} />

      <section className="mt-4 rounded-2xl border border-line bg-white p-4">
        <h2 className="mb-2 font-bold">تفاصيل الطلب</h2>
        <ul className="divide-y divide-line">
          {order.order_items.map((it) => (
            <li key={it.id} className="py-2 text-sm">
              <div className="flex justify-between">
                <span>
                  {it.quantity} × {it.item_name}
                </span>
                <span>{formatPrice(it.line_total)}</span>
              </div>
              {it.selected_options && <p className="text-xs text-pine">+ {it.selected_options}</p>}
            </li>
          ))}
        </ul>
        {Number(order.discount_amount) > 0 && (
          <div className="mt-2 flex justify-between text-sm font-bold text-emerald-700">
            <span>خصم الكوبون ({order.promo_code})</span>
            <span>- {formatPrice(order.discount_amount)}</span>
          </div>
        )}
        <div className="mt-3 flex justify-between border-t border-line pt-3 font-bold">
          <span>الإجمالي</span>
          <span>{formatPrice(order.total)}</span>
        </div>
      </section>

      {!isInactive && (
        <OrderTableServiceBox
          restaurantId={order.restaurant_id}
          restaurant={r}
          initialTable={detectedTable}
        />
      )}

      {(order.status === 'completed' || isInactive) && (
        <ReorderButton
          restaurantId={order.restaurant_id}
          items={order.order_items}
          customerName={order.customer_name}
          customerPhone={order.customer_phone}
        />
      )}

      {canCancel && (
        <button
          type="button"
          onClick={cancelOrder}
          disabled={cancelling}
          className="mt-4 w-full rounded-xl border border-danger/40 py-3 font-bold text-danger hover:bg-danger/10"
        >
          {cancelling ? 'جاري الإلغاء...' : 'إلغاء الطلب'}
        </button>
      )}

      {cancelError && (
        <p className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">{cancelError}</p>
      )}

      <div className="mt-6 flex gap-4">
        <Link href="/orders" className="text-pine underline">
          كل طلباتي
        </Link>
        <Link href="/" className="text-pine underline">
          العودة للقائمة
        </Link>
      </div>
    </div>
  );
}
