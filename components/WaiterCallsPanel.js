'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/format';

function playWaiterBell() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [
      { freq: 987.77, start: 0, duration: 0.25 },
      { freq: 1318.51, start: 0.22, duration: 0.45 },
    ];
    notes.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    });
  } catch {}
}

export default function WaiterCallsPanel({ restaurantId }) {
  const [calls, setCalls] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [muted, setMuted] = useState(false);
  const prevCountRef = useRef(0);

  const loadCalls = useCallback(async () => {
    if (!restaurantId) return;
    const { data } = await supabase
      .from('waiter_requests')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });
    const list = data || [];
    if (list.length > prevCountRef.current && !muted) {
      playWaiterBell();
    }
    prevCountRef.current = list.length;
    setCalls(list);
  }, [restaurantId, muted]);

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

  useEffect(() => {
    if (calls.length === 0 || muted) return;
    const reminder = setInterval(() => playWaiterBell(), 12000);
    return () => clearInterval(reminder);
  }, [calls.length, muted]);

  async function markDone(id) {
    setBusyId(id);
    const { error } = await supabase
      .from('waiter_requests')
      .update({ status: 'completed' })
      .eq('id', id);
    if (!error) {
      setCalls((prev) => {
        const next = prev.filter((c) => c.id !== id);
        prevCountRef.current = next.length;
        return next;
      });
    }
    setBusyId(null);
  }

  if (calls.length === 0) return null;

  return (
    <div className="mb-6 rounded-2xl border-2 border-amber-400 bg-amber-50/70 p-4 shadow-sm" dir="rtl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">🔔</span>
          <h3 className="font-bold text-amber-950 text-sm">نداءات الطاولات الحالية ({calls.length})</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => playWaiterBell()}
            className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
          >
            🔊 تجربة الجرس
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-ink/70"
          >
            {muted ? '🔇 مكتوم' : '🔔 الصوت مفعل'}
          </button>
          <span className="animate-pulse rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
            بانتظار الخدمة
          </span>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {calls.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                  طاولة {c.table_number}
                </span>
                <span className="font-bold text-sm text-ink">{c.call_type}</span>
              </div>
              {c.message && <p className="mt-1 text-xs font-medium text-ink/80">«{c.message}»</p>}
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
