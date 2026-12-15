'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function OrderRatingBox({ order, onRated }) {
  const [rating, setRating] = useState(order?.rating || 5);
  const [comment, setComment] = useState(order?.review_comment || '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(Boolean(order?.rating));
  const [alreadyRatedBefore, setAlreadyRatedBefore] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    if (!order || order.rating || !order.customer_phone || !order.restaurant_id) return;
    supabase
      .from('orders')
      .select('id')
      .eq('restaurant_id', order.restaurant_id)
      .eq('customer_phone', order.customer_phone)
      .not('rating', 'is', null)
      .neq('id', order.id)
      .limit(1)
      .then(({ data }) => {
        if (data && data.length > 0) setAlreadyRatedBefore(true);
      });
  }, [order]);

  if (!order || order.status !== 'completed') return null;

  if (alreadyRatedBefore && !saved) {
    return (
      <section className="mt-5 rounded-2xl border border-line bg-cream/60 p-4 text-sm text-ink/70">
        ✓ شكراً لك، سبق وأن قمت بتقييم <strong className="text-ink">{order.restaurants?.name || 'هذا المكان'}</strong> مسبقاً.
      </section>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setErrMsg('');
    const { error } = await supabase.rpc('submit_order_rating', {
      p_order_id: order.id,
      p_rating: rating,
      p_comment: comment,
    });
    setBusy(false);
    if (error) {
      setErrMsg('لقد قمت بتقييم هذا المكان مسبقاً بنفس رقم الجوال.');
    } else {
      setSaved(true);
      if (onRated) onRated(rating, comment);
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-saffron bg-saffron-soft/50 p-4">
      <h2 className="font-display text-lg font-bold text-ink">
        كيف كانت تجربتك مع {order.restaurants?.name || 'المكان'}؟
      </h2>
      {saved ? (
        <div className="mt-2 text-sm">
          <p className="font-bold text-pine">
            شكراً لتقييمك: {'★'.repeat(rating)}{'☆'.repeat(5 - rating)}
          </p>
          {comment && <p className="mt-1 text-ink/70">"{comment}"</p>}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 space-y-3">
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
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="اكتب ملاحظتك أو رأيك في الطلب (اختياري)..."
            className="w-full rounded-xl border border-line bg-white px-3 py-2 text-base outline-none focus:border-pine"
          />
          {errMsg && <p className="text-xs font-bold text-danger">{errMsg}</p>}
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-pine px-5 py-2 text-sm font-bold text-white hover:bg-pine-dark disabled:opacity-50"
          >
            {busy ? 'جاري الإرسال...' : 'إرسال التقييم'}
          </button>
        </form>
      )}
    </section>
  );
}
