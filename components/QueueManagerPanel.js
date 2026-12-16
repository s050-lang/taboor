'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/format';

export default function QueueManagerPanel({ restaurant }) {
  const [tickets, setTickets] = useState([]);
  const [section, setSection] = useState('families');
  const [busyId, setBusyId] = useState(null);

  const loadQueue = useCallback(async () => {
    if (!restaurant?.id) return;
    const { data } = await supabase
      .from('queue_tickets')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .in('status', ['waiting', 'called'])
      .order('ticket_number', { ascending: true });
    setTickets(data || []);
  }, [restaurant?.id]);

  useEffect(() => {
    loadQueue();
    const poll = setInterval(loadQueue, 5000);
    const channel = supabase
      .channel(`queue-admin-${restaurant?.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'queue_tickets', filter: `restaurant_id=eq.${restaurant?.id}` }, () => loadQueue())
      .subscribe();
    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [restaurant?.id, loadQueue]);

  async function updateTicket(id, nextStatus) {
    setBusyId(id);
    const payload = nextStatus === 'called' ? { status: 'called', called_at: new Date().toISOString() } : { status: nextStatus };
    const { error } = await supabase.from('queue_tickets').update(payload).eq('id', id);
    if (!error) loadQueue();
    setBusyId(null);
  }

  const filtered = tickets.filter((t) => t.section === section);
  const familiesCount = tickets.filter((t) => t.section === 'families').length;
  const singlesCount = tickets.filter((t) => t.section === 'singles').length;

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white p-3.5">
        <div className="flex gap-2 text-xs font-bold">
          <button type="button" onClick={() => setSection('families')} className={`rounded-full px-4 py-2 ${section === 'families' ? 'bg-pine text-white' : 'bg-cream text-ink/70'}`}>
            👨‍👩‍👧‍👦 العوائل ({familiesCount})
          </button>
          <button type="button" onClick={() => setSection('singles')} className={`rounded-full px-4 py-2 ${section === 'singles' ? 'bg-pine text-white' : 'bg-cream text-ink/70'}`}>
            👤 الأفراد / الشباب ({singlesCount})
          </button>
        </div>
        <span className="text-xs text-ink/60">مهلة الحضور: {restaurant?.queue_grace_minutes || 5} دقائق</span>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink/60">
          لا يوجد ضيوف في قائمة الانتظار لهذا القسم حالياً.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((t) => {
            const isCalled = t.status === 'called';
            return (
              <li key={t.id} className={`rounded-2xl border p-4 bg-white ${isCalled ? 'border-2 border-emerald-500 bg-emerald-50/30' : 'border-line'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-display text-3xl font-black text-pine">#{t.ticket_number}</span>
                    <span className="ms-2 rounded-full bg-cream px-2.5 py-0.5 text-xs font-bold text-ink">{t.guests_count} ضيوف</span>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${isCalled ? 'bg-emerald-100 text-emerald-800 animate-pulse' : 'bg-amber-100 text-amber-900'}`}>
                    {isCalled ? 'تم الاستدعاء' : 'في الانتظار'}
                  </span>
                </div>

                <p className="mt-2 text-sm font-bold text-ink">
                  {t.customer_name} • <a href={`tel:${t.customer_phone}`} className="text-pine underline" dir="ltr">{t.customer_phone}</a>
                </p>
                <p className="mt-0.5 text-[11px] text-ink/50">{formatDateTime(t.created_at)}</p>

                <div className="mt-3 flex gap-2">
                  {!isCalled ? (
                    <button type="button" disabled={busyId === t.id} onClick={() => updateTicket(t.id, 'called')} className="flex-1 rounded-xl bg-amber-500 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50">
                      📢 استدعاء الضيف
                    </button>
                  ) : (
                    <>
                      <button type="button" disabled={busyId === t.id} onClick={() => updateTicket(t.id, 'seated')} className="flex-1 rounded-xl bg-pine py-2 text-xs font-bold text-white hover:bg-pine-dark disabled:opacity-50">
                        ✓ تم الجلوس
                      </button>
                      <button type="button" disabled={busyId === t.id} onClick={() => updateTicket(t.id, 'skipped')} className="rounded-xl border border-danger/40 px-3 py-2 text-xs font-bold text-danger hover:bg-danger/10 disabled:opacity-50">
                        ⏭️ تخطي
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
