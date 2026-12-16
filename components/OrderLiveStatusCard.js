'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function OrderLiveStatusCard({ order, onConfirmed }) {
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [busy, setBusy] = useState(false);

  const prepMinutes = Number(order?.restaurants?.prep_time_minutes) || 15;
  const isAccepted = order?.status === 'preparing' || order?.status === 'ready_for_pickup';

  useEffect(() => {
    if (!isAccepted) {
      setSecondsLeft(null);
      return;
    }
    const startMs = order?.accepted_at ? new Date(order.accepted_at).getTime() : new Date(order.created_at).getTime();
    const endMs = startMs + prepMinutes * 60000;

    const tick = () => setSecondsLeft(Math.max(0, Math.floor((endMs - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [isAccepted, order?.accepted_at, order?.created_at, prepMinutes]);

  if (!order || order.status === 'cancelled' || order.status === 'no_show') return null;

  async function handleConfirm(onTime) {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.rpc('confirm_order_delivery', {
      p_order_id: order.id,
      p_on_time: onTime,
    });
    setBusy(false);
    if (!error) onConfirmed?.(onTime);
  }

  if (order.status === 'pending') {
    return (
      <div className="mt-5 rounded-2xl border-2 border-saffron bg-saffron-soft/50 p-5 text-center" dir="rtl">
        <div className="mb-1 text-2xl animate-bounce">⏳</div>
        <h2 className="font-display text-lg font-extrabold text-ink">بإنتظار قبول الطلب</h2>
        <p className="mt-1 text-xs text-ink/70">سيتم إشعارك فور تأكيد الطلب من قبل المكان.</p>
      </div>
    );
  }

  const timeFinished = isAccepted && secondsLeft === 0;
  const mins = secondsLeft !== null ? String(Math.floor(secondsLeft / 60)).padStart(2, '0') : '00';
  const secs = secondsLeft !== null ? String(secondsLeft % 60).padStart(2, '0') : '00';

  if (isAccepted) {
    return (
      <div className="mt-5 space-y-3" dir="rtl">
        <div className="rounded-2xl border-2 border-pine bg-white p-5 text-center shadow-sm">
          <span className="inline-block rounded-full bg-pine-soft px-3 py-1 text-xs font-extrabold text-pine">
            ✅ تم قبول الطلب — تفضّل بالتوجه للفرع
          </span>

          <div className="my-3 rounded-2xl border border-dashed border-pine/40 bg-cream/60 py-4 px-3">
            <span className="block text-[11px] font-bold text-ink/60">رقم طلبك</span>
            <span className="font-display text-5xl font-black text-pine" dir="ltr">#{order.order_number}</span>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-bold text-ink/80">
              <span>🪪</span>
              <span>لطفاً، أبرز هذا الرقم للكاشير عند الوصول لإتمام الدفع واستلام طلبك</span>
            </p>
          </div>

          {!timeFinished ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 py-2.5 px-3">
              <p className="text-xs font-bold text-amber-900">
                ⏱️ طلبك سيكون جاهز خلال: <span className="font-mono text-base font-black text-amber-950" dir="ltr">{mins}:{secs}</span> دقيقة
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
              <div className="mb-1 text-xl">⏰</div>
              <p className="text-sm font-extrabold text-ink">هل تم تسليم طلبك في الوقت المحدد؟</p>
              <p className="mt-0.5 text-[11px] text-ink/60">إجابتك تساعدنا في تحسين دقة وقت التجهيز وتفتح لك التقييم</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => handleConfirm(true)} className="rounded-xl bg-pine py-2.5 text-xs font-bold text-white hover:bg-pine-dark disabled:opacity-50">
                  ✓ نعم، في الوقت
                </button>
                <button type="button" disabled={busy} onClick={() => handleConfirm(false)} className="rounded-xl border border-danger/40 bg-white py-2.5 text-xs font-bold text-danger hover:bg-danger/10 disabled:opacity-50">
                  ✕ لا، تأخر الطلب
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}
