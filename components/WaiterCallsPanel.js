'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/format';

export default function WaiterCallsPanel({ restaurantId }) {
  const [calls, setCalls] = useState([]);
  const [busyId, setBusyId] = useState(null);

  const loadCalls = useCallback(async () => {
    if (!restaurantId) return;
    const { data } = await supabase
      .from('waiter_requests')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });
    setCalls(data || []);
  }, [restaurantId]);

  useEffect(() => {
    loadCalls();
    const channel = supabase
      .channel(`waiter-calls-${restaurantId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'waiter_requests', filter: `restaurant_id=eq.${restaurantId}` },
        () => loadCalls()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [restaurantId, loadCalls]);

  async function markDone(id) {
    setBusyId(id);
    const { error } = await supabase
      .from('waiter_requests')
      .update({ status: 'completed' })
      .eq('id', id);
    if (!error) {
      setCalls((prev) => prev.filter((c) => c.id !== id));
    }
    setBusyId(null);
  }

  if (calls.length === 0) return null;

  return (
    <div className="mb-6 rounded-2xl border-2 border-amber-400 bg-amber-50/70 p-4 shadow-sm" dir="rtl">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">🔔</span>
          <h3 className="font-bold text-amber-950 text-sm">
            نداءات الطاولات الحالية ({calls.length})
          </h3>
        </div>
        <span className="animate-pulse rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
          بانتظار الخدمة
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {calls.map((c) => (
          <div
            key={c.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                  طاولة {c.table_number}
                </span>
                <span className="font-bold text-sm text-ink">{c.call_type}</span>
              </div>
              {c.message && (
                <p className="mt-1 text-xs font-medium text-ink/80">«{c.message}»</p>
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
        ))}
      </div>
    </div>
  );
}
