'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/format';

function formatCountdown(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getGraceRemainingSeconds(calledAt, graceMinutes, nowMs) {
  if (!calledAt) return null;
  const calledMs = new Date(calledAt).getTime();
  if (!Number.isFinite(calledMs)) return null;
  const graceMs = Math.max(1, Number(graceMinutes) || 5) * 60 * 1000;
  return Math.floor((calledMs + graceMs - nowMs) / 1000);
}

function toWhatsAppInternationalPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('966')) return digits;
  if (digits.startsWith('05') && digits.length === 10) {
    return `966${digits.slice(1)}`;
  }
  if (digits.startsWith('5') && digits.length === 9) {
    return `966${digits}`;
  }
  return digits.replace(/^0+/, '');
}

function buildGuestCallWhatsAppMessage(ticket, restaurantName) {
  const guestName = ticket?.customer_name?.trim() || 'ضيفنا الكريم';
  const ticketNum = ticket?.ticket_number ? ` (#${ticket.ticket_number})` : '';
  const place = restaurantName ? ` في ${restaurantName}` : '';

  return (
    `يا هلا ${guestName}، حياك الله تفضل!\n` +
    `طاولتك جاهزة الآن${place} — تذكرة رقم${ticketNum}، نسعد بخدمتك.`
  );
}

function openGuestCallWhatsApp(ticket, restaurantName) {
  if (typeof window === 'undefined') return;
  const intlPhone = toWhatsAppInternationalPhone(ticket?.customer_phone);
  if (!intlPhone) return;

  const message = buildGuestCallWhatsAppMessage(ticket, restaurantName);
  const waUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}

export default function QueueManagerPanel({ restaurant }) {
  const [tickets, setTickets] = useState([]);
  const [section, setSection] = useState('families');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [callingNext, setCallingNext] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const restaurantId = restaurant?.id;
  const graceMinutes = Math.max(1, Number(restaurant?.queue_grace_minutes) || 5);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadQueue = useCallback(
    async (isCancelled = () => false) => {
      if (!restaurantId) {
        if (!isCancelled()) {
          setTickets([]);
          setLoading(false);
        }
        return;
      }

      const { data, error } = await supabase
        .from('queue_tickets')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .in('status', ['waiting', 'called'])
        .order('ticket_number', { ascending: true });

      if (isCancelled()) return;

      if (error) {
        setErrorMsg('تعذّر تحديث قائمة الانتظار حالياً.');
      } else {
        setErrorMsg('');
        setTickets(data || []);
      }
      setLoading(false);
    },
    [restaurantId]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadQueue(() => cancelled);

    if (!restaurantId) return () => { cancelled = true; };

    const poll = setInterval(() => loadQueue(() => cancelled), 5000);
    const channel = supabase
      .channel(`queue-admin-${restaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'queue_tickets',
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => loadQueue(() => cancelled)
      )
      .subscribe();

    return () => {
      cancelled = true;
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [restaurantId, loadQueue]);

  async function updateTicketStatus(ticketOrId, nextStatus) {
    const ticketObj =
      typeof ticketOrId === 'object' && ticketOrId !== null
        ? ticketOrId
        : tickets.find((t) => t.id === ticketOrId) || { id: ticketOrId };

    const id = ticketObj?.id;
    if (!id || busyId) return;
    setBusyId(id);
    setErrorMsg('');

    const payload =
      nextStatus === 'called'
        ? { status: 'called', called_at: new Date().toISOString() }
        : { status: nextStatus };

    const { error } = await supabase
      .from('queue_tickets')
      .update(payload)
      .eq('id', id);

    setBusyId(null);

    if (error) {
      setErrorMsg('تعذّر تنفيذ الإجراء، يرجى المحاولة مرة أخرى.');
      return;
    }

    if (nextStatus === 'called') {
      openGuestCallWhatsApp(ticketObj, restaurant?.name);
    }

    await loadQueue();
  }

  const sectionTickets = useMemo(
    () => tickets.filter((t) => t.section === section),
    [tickets, section]
  );

  const nextWaitingTicket = useMemo(
    () => sectionTickets.find((t) => t.status === 'waiting') || null,
    [sectionTickets]
  );

  const activeCalledTicket = useMemo(
    () => sectionTickets.find((t) => t.status === 'called') || null,
    [sectionTickets]
  );

  async function handleCallNext() {
    if (!nextWaitingTicket || callingNext) return;
    setCallingNext(true);
    await updateTicketStatus(nextWaitingTicket, 'called');
    setCallingNext(false);
  }

  const familiesCount = useMemo(
    () => tickets.filter((t) => t.section === 'families').length,
    [tickets]
  );

  const singlesCount = useMemo(
    () => tickets.filter((t) => t.section === 'singles').length,
    [tickets]
  );

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSection('families')}
            className={`rounded-full px-4 py-2 transition ${
              section === 'families'
                ? 'bg-pine text-white'
                : 'bg-cream text-ink/75 hover:text-ink'
            }`}
          >
            العوائل ({familiesCount})
          </button>

          <button
            type="button"
            onClick={() => setSection('singles')}
            className={`rounded-full px-4 py-2 transition ${
              section === 'singles'
                ? 'bg-pine text-white'
                : 'bg-cream text-ink/75 hover:text-ink'
            }`}
          >
            الأفراد / الشباب ({singlesCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-ink/65">
            مهلة الحضور: {graceMinutes} {graceMinutes === 1 ? 'دقيقة' : 'دقائق'}
          </span>

          <button
            type="button"
            disabled={!nextWaitingTicket || callingNext || Boolean(busyId)}
            onClick={handleCallNext}
            className="rounded-xl bg-pine px-4 py-2 text-xs font-bold text-white transition hover:bg-pine-dark disabled:cursor-not-allowed disabled:opacity-45"
          >
            {callingNext
              ? 'جاري الاستدعاء...'
              : nextWaitingTicket
                ? `التالي (#${nextWaitingTicket.ticket_number})`
                : 'التالي'}
          </button>
        </div>
      </div>

      {activeCalledTicket && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/60 bg-emerald-50/40 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-bold text-white">
              مستدعى حالياً
            </span>
            <span className="font-bold text-ink">
              يا هلا {activeCalledTicket.customer_name || 'ضيفنا'}، حياك الله تفضل — رقم #{activeCalledTicket.ticket_number} ({activeCalledTicket.guests_count} ضيوف)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCalledTicket.customer_phone && (
              <button
                type="button"
                onClick={() => openGuestCallWhatsApp(activeCalledTicket, restaurant?.name)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white transition hover:bg-emerald-700"
              >
                إرسال واتساب
              </button>
            )}
            <button
              type="button"
              disabled={busyId === activeCalledTicket.id}
              onClick={() => updateTicketStatus(activeCalledTicket, 'seated')}
              className="rounded-lg bg-pine px-3.5 py-1.5 font-bold text-white transition hover:bg-pine-dark disabled:opacity-50"
            >
              تأكيد الحضور
            </button>
            <button
              type="button"
              disabled={busyId === activeCalledTicket.id}
              onClick={() => updateTicketStatus(activeCalledTicket, 'skipped')}
              className="rounded-lg border border-danger/40 bg-white px-3 py-1.5 font-bold text-danger transition hover:bg-danger/10 disabled:opacity-50"
            >
              تخطي
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="rounded-xl bg-danger/10 p-3 text-xs font-bold text-danger">
          {errorMsg}
        </p>
      )}

      {loading ? (
        <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink/60">
          جاري تحميل قائمة الانتظار...
        </p>
      ) : sectionTickets.length === 0 ? (
