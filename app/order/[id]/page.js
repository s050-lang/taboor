jsx
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { formatPrice, ORDER_STEPS } from '@/lib/format';
import ReorderButton from '@/components/ReorderButton';

const CANCELLABLE = ['pending', 'preparing'];

export default function OrderPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingSaved, setRatingSaved] = useState(false);

  async function fetchOrder() {
    const { data } = await supabase
      .from('orders')
      .select('*, restaurants(name, branch_name, address, city), order_items(*)')
      .eq('id', id)
      .maybeSingle();
    setOrder(data);
    if (data?.rating) {
      setRating(data.rating);
      setReviewComment(data.review_comment || '');
      setRatingSaved(true);
    }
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
    setCancelling(true);
    setCancelError('');
    const { error } = await supabase.rpc('cancel_my_order', { p_order_id: id });
    setCancelling(false);
    setConfirmOpen(false);

    if (error) {
      setCancelError(/[\u0600-\u06FF]/.test(error.message) ? error.message : 'تعذّر إلغاء الطلب، حاول مرة أخرى.');
      fetchOrder();
      return;
    }
    setOrder((o) => (o ? { ...o, status: 'cancelled' } : o));
  }

  async function handleRatingSubmit(e) {
    e.preventDefault();
    setSubmittingRating(true);
    const { error } = await supabase.rpc('submit_order_rating', {
      p_order_id: id,
      p_rating: rating,
      p_comment: reviewComment,
    });
    setSubmittingRating(false);
    if (!error) {
      setRatingSaved(true);
      setOrder((o) => (o ? { ...o, rating, review_comment: reviewComment } : o));
    }
  }

  if (loading || authLoading) return <p className="py-12 text-center text-ink/60">جاري التحميل...</p>;
  if (!order) return <p className="py-12 text-center text-ink/60">الطلب غير موجود.</p>;

  const r = order.restaurants;
  const cancelled = order.status === 'cancelled';
  const currentIndex = ORDER_STEPS.findIndex((s) => s.key === order.status);
  const canCancel = CANCELLABLE.includes(order.status);
  const tooLate = order.status === 'ready_for_pickup';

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

      {cancelled ? (
        <p className="mt-6 rounded-xl bg-danger/10 p-4 font-medium text-danger">تم إلغاء هذا الطلب.</p>
      ) : (
        <>
          {order.status === 'ready_for_pickup' && (
            <div className="mt-6 rounded-2xl bg-saffron p-4">
              <p className="font-bold">طلبك جاهز! تفضّل بالاستلام من الفرع.</p>
              <p className="mt-1 text-sm">
                {[r?.address, r?.city].filter(Boolean).join('، ')} — ادفع {formatPrice(order.total)} عند الاستلام.
              </p>
            </div>
          )}

          <ol className="mt-6 space-y-0">
            {ORDER_STEPS.map((step, i) => {
              const done = i < currentIndex || order.status === 'completed';
              const active = i === currentIndex && order.status !== 'completed';
              return (
                <li key={step.key} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${
                        done ? 'bg-pine text-white' : active ? 'bg-saffron text-ink' : 'bg-line text-ink/40'
                      }`}
                    >
                      {done ? '✓' : ''}
                    </span>
                    {i < ORDER_STEPS.length - 1 && (
                      <span className={`w-0.5 flex-1 ${done ? 'bg-pine' : 'bg-line'}`} style={{ minHeight: '2rem' }} />
                    )}
                  </div>
                  <div className="pb-6">
                    <p className={`font-bold ${active || done ? '' : 'text-ink/40'}`}>{step.label}</p>
                    {active && <p className="text-sm text-ink/60">{step.hint}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}

      {order.status === 'completed' && (
        <section className="mt-5 rounded-2xl border border-saffron bg-saffron-soft/50 p-4">
          <h2 className="font-display text-lg font-bold text-ink">كيف كانت تجربتك مع {r?.name}؟</h2>
          {ratingSaved ? (
            <div className="mt-2 text-sm">
              <p className="font-bold text-pine">
                شكراً لتقييمك: {'★'.repeat(order.rating || rating)}
                {'☆'.repeat(5 - (order.rating || rating))}
              </p>
              {order.review_comment && <p className="mt-1 text-ink/70">"{order.review_comment}"</p>}
            </div>
          ) : (
            <form onSubmit={handleRatingSubmit} className="mt-3 space-y-3">
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`text-3xl transition ${star <= rating ? 'text-amber-500 scale-110' : 'text-ink/25'}`}
                  >
                    ★
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب ملاحظتك أو رأيك في الطلب (اختياري)..."
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-pine"
              />
              <button
                type="submit"
                disabled={submittingRating}
                className="rounded-xl bg-pine px-5 py-2 text-sm font-bold text-white hover:bg-pine-dark disabled:opacity-50"
              >
                {submittingRating ? 'جاري الإرسال...' : 'إرسال التقييم'}
              </button>
            </form>
          )}
        </section>
      )}

      <section className="mt-4 rounded-2xl border border-line bg-white p-4">
        <h2 className="mb-2 font-bold">تفاصيل الطلب</h2>
        <ul className="divide-y divide-line">
          {order.order_items.map((it) => (
            <li key={it.id} className="py-2 text-sm">
              <div className="flex justify-between">
                <span className="font-medium">
                  {it.quantity} × {it.item_name}
                </span>
                <span>{formatPrice(it.line_total)}</span>
              </div>
              {it.selected_options && (
                <p className="mt-0.5 text-xs text-pine">+ {it.selected_options}</p>
              )}
            </li>
          ))}
        </ul>

        {Number(order.discount_amount) > 0 && (
          <div className="mt-2 flex justify-between text-sm font-bold text-emerald-700">
            <span>خصم الكوبون ({order.promo_code})</span>
            <span>- {formatPrice(order.discount_amount)}</span>
          </div>
        )}

        {order.notes && <p className="mt-3 text-sm text-ink/60">ملاحظاتك: {order.notes}</p>}
        <div className="mt-3 flex justify-between border-t border-line pt-3 font-bold">
          <span>الإجمالي (الدفع عند الاستلام)</span>
          <span>{formatPrice(order.total)}</span>
        </div>
      </section>

      {(order.status === 'completed' || order.status === 'cancelled') && (
        <ReorderButton
          restaurantId={order.restaurant_id}
          items={order.order_items}
          customerName={order.customer_name}
          customerPhone={order.customer_phone}
        />
      )}

      {(canCancel || tooLate) && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => {
              setCancelError('');
              setConfirmOpen(true);
            }}
            disabled={!canCancel}
            className="w-full rounded-xl border border-danger/40 py-3 font-bold text-danger hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            إلغاء الطلب
          </button>
          {tooLate && <p className="mt-2 text-center text-xs text-ink/60">لا يمكن إلغاء الطلب بعد جاهزيته للاستلام.</p>}
        </div>
      )}

      {cancelError && (
        <p role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
          {cancelError}
        </p>
      )}

يُرجى استخدام الرمز البرمجي بحذر.
كل طلباتي
العودة للمطاعم
{confirmOpen && (
<div
className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
onClick={() => !cancelling && setConfirmOpen(false)}
>
<div
role="dialog"
aria-modal="true"
aria-labelledby="cancel-title"
className="w-full max-w-sm rounded-2xl bg-white p-6"
onClick={(e) => e.stopPropagation()}
>

إلغاء الطلب؟
سيتم إلغاء الطلب #{order.order_number} ولن يجهّزه المطعم. لا يمكن التراجع عن هذا الإجراء.
<button
type="button"
onClick={() => setConfirmOpen(false)}
disabled={cancelling}
className="rounded-xl border border-line py-2.5 font-medium hover:bg-paper disabled:opacity-60"
>
تراجع


{cancelling ? 'جاري الإلغاء...' : 'نعم، ألغِ الطلب'}




)}

);
}
