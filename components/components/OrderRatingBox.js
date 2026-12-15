'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function OrderRatingBox({ order, onRated }) {
  const [rating, setRating] = useState(order?.rating || 5);
  const [comment, setComment] = useState(order?.review_comment || '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(Boolean(order?.rating));

  if (!order || order.status !== 'completed') return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc('submit_order_rating', {
      p_order_id: order.id,
      p_rating: rating,
      p_comment: comment,
    });
    setBusy(false);
    if (!error) {
      setSaved(true);
      if (onRated) onRated(rating, comment);
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-saffron bg-saffron-soft/50 p-4">
      <h2 className="font-display text-lg font-bold text-ink">
        كيف كانت تجربتك مع {order.restaurants?.name || 'المطعم'}؟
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
            className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-pine"
          />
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
