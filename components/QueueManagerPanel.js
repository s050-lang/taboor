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
  const name = ticket?.customer_name ? ` ${ticket.customer_name}` : '';
  const ticketNum = ticket?.ticket_number ? ` (#${ticket.ticket_number})` : '';
  const place = restaurantName ? ` في ${restaurantName}` : '';

  return (
    `حياك الله${name}، أهلاً بك${place}.\n` +
    `طاولتك جاهزة الآن برقم${ticketNum}، نرجو منك التوجه إلى الموظف لخدمتك.`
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
              رقم #{activeCalledTicket.ticket_number} — {activeCalledTicket.customer_name} ({activeCalledTicket.guests_count} ضيوف)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCalledTicket.customer_phone && (
              <button
                type="button"
                onClick={() => openGuestCallWhatsApp(activeCalledTicket, restaurant?.name)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white transition hover:bg-emerald-700"
              >
                واتساب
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
        <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink/60">
          لا يوجد ضيوف في قائمة الانتظار لهذا القسم حالياً.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sectionTickets.map((ticket, idx) => {
            const isCalled = ticket.status === 'called';
            const remainingSecs = isCalled
              ? getGraceRemainingSeconds(ticket.called_at, graceMinutes, nowMs)
              : null;
            const isExpired = typeof remainingSecs === 'number' && remainingSecs <= 0;

            return (
              <li
                key={ticket.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-4 transition ${
                  isCalled
                    ? 'border-2 border-emerald-500 bg-emerald-50/25 shadow-sm'
                    : 'border-line'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-3xl font-black text-pine">
                        #{ticket.ticket_number}
                      </span>
                      <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-bold text-ink">
                        {ticket.guests_count} {Number(ticket.guests_count) === 1 ? 'ضيف' : 'ضيوف'}
                      </span>
                      {!isCalled && (
                        <span className="text-[11px] font-semibold text-ink/50">
                          الترتيب: {idx + 1}
                        </span>
                      )}
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        isCalled
                          ? isExpired
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-800'
                          : 'bg-cream text-ink/75'
                      }`}
                    >
                      {isCalled
                        ? isExpired
                          ? 'انتهت المهلة (بانتظار الموظف)'
                          : 'تم الاستدعاء'
                        : 'في الانتظار'}
                    </span>
                  </div>

                  {isCalled && typeof remainingSecs === 'number' && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-line/70 bg-paper/70 px-3 py-1.5 text-xs">
                      <span className="font-medium text-ink/70">عدّاد المهلة:</span>
                      <span
                        className={`font-mono font-bold ${
                          isExpired ? 'text-danger' : 'text-emerald-800'
                        }`}
                        dir="ltr"
                      >
                        {isExpired ? '00:00' : formatCountdown(remainingSecs)}
                      </span>
                    </div>
                  )}

                  <p className="mt-2.5 text-sm font-bold text-ink">
                    {ticket.customer_name}
                    {ticket.customer_phone && (
                      <>
                        {' • '}
                        <a
                          href={`tel:${ticket.customer_phone}`}
                          className="text-pine underline"
                          dir="ltr"
                        >
                          {ticket.customer_phone}
                        </a>
                      </>
                    )}
                  </p>

                  <p className="mt-0.5 text-[11px] text-ink/50">
                    {formatDateTime(ticket.created_at)}
                  </p>
                </div>

                <div className="mt-4 flex gap-2">
                  {!isCalled ? (
                    <button
                      type="button"
                      disabled={busyId === ticket.id}
                      onClick={() => updateTicketStatus(ticket, 'called')}
                      className="flex-1 rounded-xl bg-amber-500 py-2 text-xs font-bold text-white transition hover:bg-amber-600 disabled:opacity-50"
                    >
                      استدعاء الضيف
                    </button>
                  ) : (
                    <>
                      {ticket.customer_phone && (
                        <button
                          type="button"
                          onClick={() => openGuestCallWhatsApp(ticket, restaurant?.name)}
                          className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                        >
                          واتساب
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyId === ticket.id}
                        onClick={() => updateTicketStatus(ticket, 'seated')}
                        className="flex-1 rounded-xl bg-pine py-2 text-xs font-bold text-white transition hover:bg-pine-dark disabled:opacity-50"
                      >
                        تأكيد الحضور
                      </button>

                      <button
                        type="button"
                        disabled={busyId === ticket.id}
                        onClick={() => updateTicketStatus(ticket, 'skipped')}
                        className="rounded-xl border border-danger/40 px-3 py-2 text-xs font-bold text-danger transition hover:bg-danger/10 disabled:opacity-50"
                      >
                        تخطي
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
