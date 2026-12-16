'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/format';
import WaiterSoundAlert from './WaiterSoundAlert';

function getCallStyle(callType = '') {
  if (callType.includes('حساب') || callType.includes('دفع') || callType.includes('فاتورة')) {
    return { icon: '💳', badge: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
  }
  if (callType.includes('إضاف') || callType.includes('أدوات') || callType.includes('مناديل')) {
    return { icon: '🍴', badge: 'bg-sky-100 text-sky-900 border-sky-300' };
  }
  return { icon: '🙋‍♂️', badge: 'bg-amber-100 text-amber-900 border-amber-300' };
}

function getWaitingLabel(createdAt, nowMs) {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  return `منذ ${mins} د`;
}

export default function WaiterCallsPanel({ restaurantId }) {
  const [calls, setCalls] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadCalls = useCallback(async () => {
    if (!restaurantId) return;
    const { data, error } = await supabase.rpc('get_restaurant_waiter_calls', {
      p_restaurant_id: restaurantId,
    });
    if (!error && Array.isArray(data)) {
      setCalls(data);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadCalls();
    const poll = setInterval(loadCalls, 4000);
    const clock = setInterval(() => setNowMs(Date.now()), 15000);

    const channel = supabase
      .channel(`waiter-calls-${restaurantId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'waiter_requests', filter: `restaurant_id=eq.${restaurantId}` },
        () => loadCalls()
      )
      .subscribe();

    return () => {
      clearInterval(poll);
      clearInterval(clock);
      supabase.removeChannel(channel);
    };
  }, [restaurantId, loadCalls]);

  async function markDone(id) {
    setBusyId(id);
    const { error } = await supabase.rpc('complete_waiter_call', { p_call_id: id });
    if (!error) setCalls((prev) => prev.filter((c) => c.id !== id));
    setBusyId(null);
  }

  const callIds = useMemo(() => calls.map((c) => c.id), [calls]);

  return (
    <div className="mb-5" dir="rtl">
      <div className="mb-2 flex items-center justify-end">
        <WaiterSoundAlert callIds={callIds} />
      </div>

      {calls.length > 0 && (
        <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 shadow-md">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-950">
              🛎️ نداءات الطاولات الحالية ({calls.length})
            </h3>
            <span className="animate-pulse rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
              بانتظار الخدمة
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {calls.map((c) => {
              const style = getCallStyle(c.call_type);
              const waitingLabel = getWaitingLabel(c.created_at, nowMs);
              const isLate = nowMs - new Date(c.created_at).getTime() >= 180000; // أكثر من 3 دقائق

              return (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border bg-white p-3 ${
                    isLate ? 'border-danger/60 ring-1 ring-danger/20' : 'border-amber-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-950">
                        طاولة {c.table_number}
                      </span>
                      <span className={`rounded-lg border px-2 py-0.5 text-xs font-bold ${style.badge}`}>
                        {style.icon} {c.call_type}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isLate ? 'bg-danger/10 text-danger' : 'bg-cream text-ink/70'
                        }`}
                      >
                        ⏱️ {waitingLabel}
                      </span>
                    </div>
                    {c.message && (
                      <p className="mt-1.5 text-xs font-medium text-ink/80">«{c.message}»</p>
                    )}
                    <p className="mt-1 text-[11px] text-ink/50">{formatDateTime(c.created_at)}</p>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => markDone(c.id)}
                    className="shrink-0 rounded-xl bg-pine px-3 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    ✓ تم
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
