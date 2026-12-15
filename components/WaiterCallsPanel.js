'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/format';

function playWaiterBell() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();

    const notes = [1046.5, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.45);
    });
  } catch {}
}

export default function WaiterCallsPanel({ restaurantId }) {
  const [calls, setCalls] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const seenIds = useRef(new Set());
  const firstRun = useRef(true);

  const loadCalls = useCallback(async () => {
    if (!restaurantId) return;
    const { data } = await supabase
      .from('waiter_requests')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });
    const list = data || [];

    if (firstRun.current) {
      list.forEach((c) => seenIds.current.add(c.id));
      firstRun.current = false;
    } else {
      let hasNew = false;
      list.forEach((c) => {
        if (!seenIds.current.has(c.id)) {
          seenIds.current.add(c.id);
          hasNew = true;
        }
      });
      if (hasNew && soundEnabled) playWaiterBell();
    }
    setCalls(list);
  }, [restaurantId, soundEnabled]);

  useEffect(() => {
    loadCalls();
    const poll = setInterval(loadCalls, 6000);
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
      supabase.removeChannel(channel);
    };
  }, [restaurantId, loadCalls]);

  useEffect(() => {
    if (!soundEnabled || calls.length === 0) return;
    const reminder = setInterval(() => playWaiterBell(), 10000);
    return () => clearInterval(reminder);
  }, [soundEnabled, calls.length]);

  async function markDone(id) {
    setBusyId(id);
    const { error } = await supabase.from('waiter_requests').update({ status: 'completed' }).eq('id', id);
    if (!error) setCalls((prev) => prev.filter((c) => c.id !== id));
    setBusyId(null);
  }

  return (
    <div className="mb-5" dir="rtl">
      <div className="mb-2 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            const next = !soundEnabled;
            setSoundEnabled(next);
            if (next) playWaiterBell();
          }}
          className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
            soundEnabled ? 'border-amber-400 bg-amber-100 text-amber-900' : 'border-line bg-white text-ink/60'
          }`}
        >
          {soundEnabled ? '🛎️ جرس النادل: مفعّل (اضغط للتجربة)' : '🔕 جرس النادل: مكتوم'}
        </button>
      </div>

      {calls.length > 0 && (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/80 p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold text-amber-950 text-sm">🛎️ نداءات الطاولات الحالية ({calls.length})</h3>
            <span className="animate-pulse rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">بانتظار الخدمة</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {calls.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">طاولة {c.table_number}</span>
                    <span className="font-bold text-sm text-ink">{c.call_type}</span>
                  </div>
                  {c.message && <p className="mt-1 text-xs font-medium text-ink/80">«{c.message}»</p>}
                  <p className="mt-1 text-[11px] text-ink/50">{formatDateTime(c.created_at)}</p>
                </div>
                <button type="button" disabled={busyId === c.id} onClick={() => markDone(c.id)} className="shrink-0 rounded-xl bg-pine px-3 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50">
                  ✓ تم
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
