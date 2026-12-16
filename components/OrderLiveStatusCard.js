'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const PENDING_TIMEOUT_SEC = 120; // دقيقتان مهلة قبول الطلب

function formatTimer(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function OrderLiveStatusCard({ order, onConfirmed, onMissed }) {
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [pendingLeft, setPendingLeft] = useState(null);
  const [busy, setBusy] = useState(false);

  const prepMinutes = Number(order?.restaurants?.prep_time_minutes) || 15;
  const isPending = order?.status === 'pending';
  const isAccepted = order?.status === 'preparing' || order?.status === 'ready_for_pickup';

  // عداد انتظار قبول الطلب (دقيقتان)
  useEffect(() => {
    if (!isPending || !order?.created_at) {
      setPendingLeft(null);
      return;
    }

    const endMs = new Date(order.created_at).getTime() + PENDING_TIMEOUT_SEC * 1000;

    const tick = () => {
      const rem = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setPendingLeft(rem);
      if (rem === 0) {
        supabase
          .from('orders')
          .update({ status: 'missed' })
          .eq('id', order.id)
          .eq('status', 'pending')
          .then(({ error }) => {
            if (!error) onMissed?.();
          });
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [isPending, order?.id, order?.created_at, onMissed]);

  // عداد وقت التحضير بعد قبول الطلب
  useEffect(() => {
    if (!isAccepted) {
      setSecondsLeft(null);
      return;
    }
    const startMs = order?.accepted_at
      ? new Date(order.accepted_at).getTime()
      : new Date(order.created_at).getTime();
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

  // حالة انتهاء المهلة وعدم رد المنشأة
  if (order.status === 'missed') {
    return (
      <div
        className="mt-5 rounded-2xl border-2 border-danger/30 bg-danger/5 p-5 text-center"
        dir="rtl"
      >
        <div className="mb-1 text-3xl">😕</div>
        <h2 className="font-display text-lg font-extrabold text-danger">لم يتم الرد على الطلب</h2>
        <p className="mt-1 text-xs text-ink/70">
          عذراً، انتهت مهلة قبول الطلب ولم يتمكن الفرع من الرد حالياً. يمكنك إعادة الطلب بالضغط على زر «إعادة الطلب» بالأسفل.
        </p>
      </div>
    );
  }

  // حالة انتظار قبول المنشأة مع العداد التنازلي
  if (isPending) {
    const isUrgent = pendingLeft !== null && pendingLeft <= 30;
    return (
      <div
        className={`mt-5 rounded-2xl border-2 p-5 text-center transition ${
          isUrgent ? 'border-danger bg-danger/5' : 'border-saffron bg-saffron-soft/50'
        }`}
        dir="rtl"
      >
        <div className="mb-1 text-2xl animate-bounce">⏳</div>
        <h2 className="font-display text-lg font-extrabold text-ink">بانتظار قبول الطلب</h2>
        <p className="mt-1 text-xs text-ink/70">سيتم إشعارك فور تأكيد الطلب من قبل المنشأة.</p>

        {pendingLeft !== null && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-bold shadow-xs">
            <span className="text-ink/60">الوقت المتبقي للرد:</span>
            <span
              className={`font-mono text-sm font-black ${
                isUrgent ? 'text-danger' : 'text-pine'
              }`}
              dir="ltr"
            >
              {formatTimer(pendingLeft)}
            </span>
          </div>
        )}
      </div>
    );
  }

  const timeFinished = isAccepted && secondsLeft === 0;

  if (isAccepted) {
    return (
      <div className="mt-5 space-y-3" dir="rtl">
        <div className="rounded-2xl border-2 border-pine bg-white p-5 text-center shadow-sm">
          <span className="inline-block rounded-full bg-pine-soft px-3 py-1 text-xs font-extrabold text-pine">
            ✅ تم قبول الطلب — تفضّل بالتوجه للفرع
          </span>

          <div className="my-3 rounded-2xl border border-dashed border-pine/40 bg-cream/60 px-3 py-4">
            <span className="block text-[11px] font-bold text-ink/60">رقم طلبك</span>
            <span className="font-display text-5xl font-black text-pine" dir="ltr">
              #{order.order_number}
            </span>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-bold text-ink/80">
              <span>🪪</span>
              <span>لطفاً، أبرز هذا الرقم للكاشير عند الوصول لإتمام الدفع واستلام طلبك</span>
            </p>
          </div>

          {!timeFinished ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
              <p className="text-xs font-bold text-amber-900">
                ⏱️ طلبك سيكون جاهز خلال:{' '}
                <span className="font-mono text-base font-black text-amber-950" dir="ltr">
                  {secondsLeft !== null ? formatTimer(secondsLeft) : '00:00'}
                </span>{' '}
                دقيقة
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
              <div className="mb-1 text-xl">⏰</div>
              <p className="text-sm font-extrabold text-ink">هل تم تسليم طلبك في الوقت المحدد؟</p>
              <p className="mt-0.5 text-[11px] text-ink/60">
                إجابتك تساعدنا في تحسين دقة وقت التجهيز وتفتح لك التقييم
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleConfirm(true)}
                  className="rounded-xl bg-pine py-2.5 text-xs font-bold text-white hover:bg-pine-dark disabled:opacity-50"
                >
                  ✓ نعم، في الوقت
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleConfirm(false)}
                  className="rounded-xl border border-danger/40 bg-white py-2.5 text-xs font-bold text-danger hover:bg-danger/10 disabled:opacity-50"
                >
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
