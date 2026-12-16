'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/format';
import { getGuestInfo, saveGuestInfo } from '@/lib/guest';
import { useAuth } from '@/components/AuthProvider';

const STORAGE_PREFIX = 'taboor_queue_ticket_';

function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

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

function unlockAndPlayChime(sharedAudioCtxRef, shouldPlaySound = true) {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtxRef.current || sharedAudioCtxRef.current.state === 'closed') {
      sharedAudioCtxRef.current = new AudioCtx();
    }

    const ctx = sharedAudioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => null);
    }

    if (!shouldPlaySound) return;

    const notes = [
      { freq: 659.25, delay: 0, dur: 0.22 },
      { freq: 880, delay: 0.2, dur: 0.24 },
      { freq: 1046.5, delay: 0.42, dur: 0.4 },
    ];

    notes.forEach(({ freq, delay, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const startAt = ctx.currentTime + delay;
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.22, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + dur + 0.02);
    });
  } catch {
    // تجاهل إذا منع المتصفح الصوت
  }
}

async function notifyBrowser(title, body, tag) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([220, 120, 220]);
    } catch {
      // تجاهل
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready.catch(() => null);
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          tag,
          renotify: true,
        });
        return;
      }
    }
    new Notification(title, { body, tag });
  } catch {
    // تجاهل
  }
}

export default function WaitingListBox({ restaurant }) {
  const { profile } = useAuth();
  const restaurantId = restaurant?.id;
  const storageKey = restaurantId ? `${STORAGE_PREFIX}${restaurantId}` : null;

  const [section, setSection] = useState('families');
  const [guestsCount, setGuestsCount] = useState(2);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [ticket, setTicket] = useState(null);
  const [aheadTickets, setAheadTickets] = useState([]);
  const [joinedBanner, setJoinedBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkingGeo, setCheckingGeo] = useState(false);
  const [geoStatus, setGeoStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const notifiedCalledIdsRef = useRef(new Set());
  const audioCtxRef = useRef(null);
  const baseTitleRef = useRef('');

  const graceMinutes = Math.max(1, Number(restaurant?.queue_grace_minutes) || 5);
  const geoEnabled = Boolean(restaurant?.queue_geo_enabled);
  const maxDistanceKm = Math.max(0.1, Number(restaurant?.queue_max_km) || 1);
  const hasCoordinates =
    Number.isFinite(Number(restaurant?.lat)) &&
    Number.isFinite(Number(restaurant?.lng));

  useEffect(() => {
    if (typeof document !== 'undefined' && !baseTitleRef.current) {
      baseTitleRef.current = document.title;
    }

    const handleFirstInteraction = () => {
      unlockAndPlayChime(audioCtxRef, false);
    };

    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const saved = getGuestInfo();
    setCustomerName((prev) => prev || saved.name || '');
    setCustomerPhone((prev) => prev || saved.phone || '');
  }, []);

  useEffect(() => {
    if (!profile) return;
    setCustomerName((prev) => prev || profile.full_name || '');
    setCustomerPhone((prev) => prev || profile.phone || '');
  }, [profile]);

  const refreshTicketAndAhead = useCallback(
    async (currentTicket, isCancelled = () => false) => {
      if (!restaurantId || !currentTicket?.id) return { aheadCount: 0, freshTicket: null };

      const { data: freshTicket } = await supabase
        .from('queue_tickets')
        .select('*')
        .eq('id', currentTicket.id)
        .maybeSingle();

      if (isCancelled()) return { aheadCount: 0, freshTicket: null };

      if (!freshTicket) {
        setTicket(null);
        setAheadTickets([]);
        if (storageKey) localStorage.removeItem(storageKey);
        return { aheadCount: 0, freshTicket: null };
      }

      setTicket(freshTicket);

      if (
        freshTicket.status === 'seated' ||
        freshTicket.status === 'skipped' ||
        freshTicket.status === 'cancelled'
      ) {
        if (storageKey) localStorage.removeItem(storageKey);
        setAheadTickets([]);
        return { aheadCount: 0, freshTicket };
      }

      const { data: activeAhead } = await supabase
        .from('queue_tickets')
        .select('id, ticket_number, status, guests_count')
        .eq('restaurant_id', restaurantId)
        .eq('section', freshTicket.section)
        .in('status', ['waiting', 'called'])
        .lt('ticket_number', freshTicket.ticket_number)
        .order('ticket_number', { ascending: true });

      if (isCancelled()) return { aheadCount: 0, freshTicket };
      const list = activeAhead || [];
      setAheadTickets(list);
      return { aheadCount: list.length, freshTicket };
    },
    [restaurantId, storageKey]
  );

  useEffect(() => {
    if (!restaurantId || !storageKey) return;
    let cancelled = false;

    const savedId = localStorage.getItem(storageKey);
    if (!savedId) return;

    refreshTicketAndAhead({ id: savedId }, () => cancelled);

    return () => {
      cancelled = true;
    };
  }, [restaurantId, storageKey, refreshTicketAndAhead]);

  useEffect(() => {
    if (!restaurantId || !ticket?.id) return;
    const isActiveTicket = ticket.status === 'waiting' || ticket.status === 'called';
    if (!isActiveTicket) return;

    let cancelled = false;
    const poll = setInterval(() => refreshTicketAndAhead(ticket, () => cancelled), 3000);

    const channel = supabase
      .channel(`queue-customer-${restaurantId}-${ticket.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'queue_tickets',
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => refreshTicketAndAhead(ticket, () => cancelled)
      )
      .subscribe();

    return () => {
      cancelled = true;
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [restaurantId, ticket, refreshTicketAndAhead]);

  // تشغيل الصوت والتنبيه تلقائياً عند استدعاء الضيف بدون زر
  useEffect(() => {
    if (!ticket || ticket.status !== 'called') {
      if (typeof document !== 'undefined' && baseTitleRef.current) {
        document.title = baseTitleRef.current;
      }
      return;
    }

    unlockAndPlayChime(audioCtxRef, true);

    if (typeof document !== 'undefined') {
      document.title = `🔔 طاولتك جاهزة (#${ticket.ticket_number}) — ${restaurant?.name || 'طابور'}`;
    }

    if (!notifiedCalledIdsRef.current.has(ticket.id)) {
      notifiedCalledIdsRef.current.add(ticket.id);
      notifyBrowser(
        `طاولتك جاهزة — ${restaurant?.name || 'طابور'}`,
        `رقمك (#${ticket.ticket_number}) وصل الآن، حياك الله ونتشرف بخدمتك.`,
        `taboor-called-${ticket.id}`
      );
    }
  }, [ticket, restaurant?.name]);

  function getCurrentPosition() {
    return new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        reject(new Error('المتصفح لا يدعم تحديد الموقع الجغرافي.'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(pos.coords),
        () =>
          reject(
            new Error(
              'يرجى السماح بالوصول إلى موقعك للتحقق من وجودك ضمن النطاق المحدد للمطعم.'
            )
          ),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
      );
    });
  }

  async function verifyLocationEligibility() {
    if (!geoEnabled || !hasCoordinates) {
      return { ok: true, distanceKm: null };
    }

    setCheckingGeo(true);
    setGeoStatus(null);

    try {
      const coords = await getCurrentPosition();
      const distanceKm = calculateDistanceKm(
        coords.latitude,
        coords.longitude,
        restaurant.lat,
        restaurant.lng
      );

      if (distanceKm > maxDistanceKm) {
        setGeoStatus({
          ok: false,
          message: `أنت خارج النطاق المسموح (${distanceKm.toFixed(1)} كم من أصل ${maxDistanceKm} كم). اقترب من المطعم للدخول في الانتظار.`,
        });
        return { ok: false, distanceKm };
      }

      setGeoStatus({
        ok: true,
        message: `موقعك ضمن النطاق المسموح (${distanceKm.toFixed(1)} كم / الحد ${maxDistanceKm} كم).`,
      });
      return { ok: true, distanceKm };
    } catch (err) {
      setGeoStatus({
        ok: false,
        message: err?.message || 'تعذّر التحقق من الموقع الجغرافي.',
      });
      return { ok: false, distanceKm: null };
    } finally {
      setCheckingGeo(false);
    }
  }

  async function handleJoinQueue(e) {
    e.preventDefault();
    if (submitting || checkingGeo || !restaurantId) return;

    unlockAndPlayChime(audioCtxRef, false);

    setErrorMsg('');
    const cleanName = customerName.trim();
    const cleanPhone = normalizePhone(customerPhone);
    const cleanGuests = Math.max(1, Math.min(30, Number(guestsCount) || 1));

    if (cleanName.length < 2) {
      setErrorMsg('يرجى كتابة اسمك.');
      return;
    }

    if (!/^05[0-9]{8}$/.test(cleanPhone)) {
      setErrorMsg('رقم الجوال غير صحيح. مثال: 0512345678');
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => null);
    }

    const geoCheck = await verifyLocationEligibility();
    if (!geoCheck.ok) {
      return;
    }

    setSubmitting(true);

    try {
      saveGuestInfo({ name: cleanName, phone: cleanPhone });

      const { data: lastRow } = await supabase
        .from('queue_tickets')
        .select('ticket_number')
        .eq('restaurant_id', restaurantId)
        .eq('section', section)
        .order('ticket_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextTicketNumber = (Number(lastRow?.ticket_number) || 0) + 1;

      const { data: created, error: insertError } = await supabase
        .from('queue_tickets')
        .insert({
          restaurant_id: restaurantId,
          section,
          ticket_number: nextTicketNumber,
          guests_count: cleanGuests,
          customer_name: cleanName,
          customer_phone: cleanPhone,
          status: 'waiting',
        })
        .select('*')
        .single();

      if (insertError) {
        setErrorMsg(
          `تعذّر تسجيلك في قائمة الانتظار (${insertError.code || 'err'}): ${insertError.message}`
        );
        return;
      }

      if (storageKey) {
        localStorage.setItem(storageKey, created.id);
      }

      setTicket(created);
      const { aheadCount: currentAhead } = await refreshTicketAndAhead(created);

      setJoinedBanner({
        ticketNumber: created.ticket_number,
        aheadCount: currentAhead,
      });

      notifyBrowser(
        `تم تسجيل دورك — ${restaurant?.name || 'طابور'}`,
        `رقمك في الانتظار هو #${created.ticket_number} وعدد الذين أمامك ${currentAhead}.`,
        `taboor-joined-${created.id}`
      );
    } catch (err) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء الانضمام للانتظار.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLeaveQueue() {
    if (!ticket?.id) return;
    await supabase
      .from('queue_tickets')
      .update({ status: 'cancelled' })
      .eq('id', ticket.id);

    if (storageKey) {
      localStorage.removeItem(storageKey);
    }
    setTicket(null);
    setAheadTickets([]);
    setJoinedBanner(null);
    if (typeof document !== 'undefined' && baseTitleRef.current) {
      document.title = baseTitleRef.current;
    }
  }

  const aheadCount = useMemo(() => {
    if (!ticket) return 0;
    return aheadTickets.length;
  }, [ticket, aheadTickets]);

  if (!restaurant?.queue_enabled) {
    return null;
  }

  if (ticket && (ticket.status === 'waiting' || ticket.status === 'called')) {
    const isCalled = ticket.status === 'called';
    const remainingSecs = isCalled
      ? getGraceRemainingSeconds(ticket.called_at, graceMinutes, nowMs)
      : null;
    const isGraceExpired = typeof remainingSecs === 'number' && remainingSecs <= 0;

    return (
      <>
        {isCalled && (
          <div
            className="fixed inset-x-0 top-0 z-50 border-b-2 border-emerald-600 bg-emerald-700 px-4 py-3 text-white shadow-lg"
            dir="rtl"
          >
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-black">
                  🔔 طاولتك جاهزة الآن — رقم #{ticket.ticket_number}
                </p>
                <p className="truncate text-[11px] text-emerald-100">
                  حياك الله يا {ticket.customer_name}، يرجى التوجه إلى الموظف.
                </p>
              </div>
              <span className="shrink-0 rounded-xl bg-white/15 px-3 py-1 text-xs font-black">
                #{ticket.ticket_number}
              </span>
            </div>
          </div>
        )}

        <section
          className={`mb-6 rounded-2xl border p-5 shadow-sm transition ${
            isCalled
              ? 'border-2 border-emerald-500 bg-emerald-50/60'
              : 'border-line bg-white'
          }`}
          dir="rtl"
        >
          {!isCalled && joinedBanner && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-pine/25 bg-pine-soft/50 px-3.5 py-2.5 text-xs text-pine">
              <p className="font-bold">
                تم تسجيل دورك بنجاح — رقمك #{joinedBanner.ticketNumber} والذين أمامك {joinedBanner.aheadCount}.
              </p>
              <button
                type="button"
                onClick={() => setJoinedBanner(null)}
                className="text-[11px] font-bold underline"
              >
                إخفاء
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-ink/60">
                قائمة الانتظار —{' '}
                {ticket.section === 'families' ? 'قسم العوائل' : 'قسم الأفراد / الشباب'}
              </p>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-display text-4xl font-black text-pine">
                  #{ticket.ticket_number}
                </span>
                <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold text-ink">
                  {ticket.guests_count} {Number(ticket.guests_count) === 1 ? 'فرد' : 'أفراد'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLeaveQueue}
              className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-ink/65 transition hover:border-danger/40 hover:text-danger"
            >
              إلغاء الدور
            </button>
          </div>

          {isCalled ? (
            <div className="mt-4 space-y-3 rounded-2xl border border-emerald-500/50 bg-white p-4">
              <p className="text-base font-black text-emerald-800">
                🔔 طاولتك جاهزة الآن
              </p>
              <p className="text-sm leading-relaxed text-ink/80">
                حياك الله يا {ticket.customer_name}، طاولتك جاهزة الآن ونتشرف بتوجهك إلى الموظف.
              </p>

              {typeof remainingSecs === 'number' && (
                <div className="flex items-center justify-between rounded-xl bg-paper px-3.5 py-2 text-xs">
                  <span className="font-semibold text-ink/70">
                    {isGraceExpired
                      ? 'انتهت مهلة الحضور — يرجى مراجعة الاستقبال'
                      : 'الوقت المحدد للحضور:'}
                  </span>
                  <span
                    className={`font-mono text-sm font-black ${
                      isGraceExpired ? 'text-danger' : 'text-emerald-800'
                    }`}
                    dir="ltr"
                  >
                    {isGraceExpired ? '00:00' : formatCountdown(remainingSecs)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-paper/80 p-4 text-center">
              <div>
                <p className="text-xs font-medium text-ink/60">رقمك في الانتظار</p>
                <p className="mt-1 font-display text-2xl font-black text-pine">
                  {ticket.ticket_number}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-ink/60">الذين أمامك</p>
                <p className="mt-1 font-display text-2xl font-black text-ink">
                  {aheadCount}
                </p>
              </div>
            </div>
          )}
        </section>
      </>
    );
  }

  return (
    <section
      className="mb-6 rounded-2xl border border-line bg-white p-5 shadow-sm"
      dir="rtl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">
            الدخول في قائمة الانتظار
          </h2>
          <p className="text-xs text-ink/65">
            احجز دورك مسبقاً وسننبهك فور جاهزية طاولتك.
          </p>
        </div>

        {geoEnabled && hasCoordinates && (
          <span className="rounded-full bg-pine-soft px-3 py-1 text-xs font-bold text-pine">
            نطاق الدخول: {maxDistanceKm} كم
          </span>
        )}
      </div>

      <form onSubmit={handleJoinQueue} className="mt-4 space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink/80">
              نوع الجلسة
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSection('families')}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  section === 'families'
                    ? 'border-pine bg-pine text-white'
                    : 'border-line bg-paper/60 text-ink/75 hover:border-pine/50'
                }`}
              >
                عوائل
              </button>
              <button
                type="button"
                onClick={() => setSection('singles')}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  section === 'singles'
                    ? 'border-pine bg-pine text-white'
                    : 'border-line bg-paper/60 text-ink/75 hover:border-pine/50'
                }`}
              >
                أفراد / شباب
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="queue-guests-count"
              className="mb-1.5 block text-xs font-bold text-ink/80"
            >
              عدد الأفراد
            </label>
            <input
              id="queue-guests-count"
              type="number"
              min="1"
              max="30"
              required
              value={guestsCount}
              onChange={(e) => setGuestsCount(e.target.value)}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold outline-none focus:border-pine"
              dir="ltr"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="الاسم"
            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-pine"
          />

          <input
            type="tel"
            required
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="رقم الجوال (05xxxxxxxx)"
            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-pine"
            dir="ltr"
          />
        </div>

        {geoStatus && (
          <p
            className={`rounded-xl px-3 py-2 text-xs font-medium ${
              geoStatus.ok
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-danger/10 text-danger'
            }`}
          >
            {geoStatus.message}
          </p>
        )}

        {errorMsg && (
          <p className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-bold text-danger">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || checkingGeo}
          className="w-full rounded-xl bg-pine py-2.5 text-sm font-bold text-white transition hover:bg-pine-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {checkingGeo
            ? 'جاري التحقق من الموقع...'
            : submitting
              ? 'جاري تسجيل الدور...'
              : 'دخول قائمة الانتظار'}
        </button>
      </form>
    </section>
  );
}
