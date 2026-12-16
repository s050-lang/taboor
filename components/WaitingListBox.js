'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/format';
import { getGuestInfo, saveGuestInfo } from '@/lib/guest';

function calcDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function WaitingListBox({ restaurant }) {
  const [section, setSection] = useState('families');
  const [guests, setGuests] = useState(2);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [ticket, setTicket] = useState(null);
  const [aheadCount, setAheadCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const saved = getGuestInfo();
    if (saved.name) setName(saved.name);
    if (saved.phone) setPhone(saved.phone);
  }, []);

  const refreshStatus = useCallback(async (t) => {
    if (!t?.id) return;
    const { data: latest } = await supabase.from('queue_tickets').select('*').eq('id', t.id).maybeSingle();
    if (!latest || ['seated', 'skipped', 'cancelled'].includes(latest.status)) {
      setTicket(null);
      return;
    }
    setTicket(latest);
    const { count } = await supabase
      .from('queue_tickets')
      .select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurant.id)
      .eq('section', latest.section)
      .eq('status', 'waiting')
      .lt('ticket_number', latest.ticket_number);
    setAheadCount(count || 0);
  }, [restaurant?.id]);

  useEffect(() => {
    if (!ticket?.id) return;
    refreshStatus(ticket);
    const poll = setInterval(() => refreshStatus(ticket), 5000);
    return () => clearInterval(poll);
  }, [ticket?.id, refreshStatus]);

  useEffect(() => {
    if (ticket?.status !== 'called' || !ticket?.called_at) { setSecondsLeft(null); return; }
    const graceMs = (Number(restaurant?.queue_grace_minutes) || 5) * 60000;
    const end = new Date(ticket.called_at).getTime() + graceMs;
    const tick = () => setSecondsLeft(Math.max(0, Math.floor((end - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [ticket?.status, ticket?.called_at, restaurant?.queue_grace_minutes]);

  if (!restaurant?.queue_enabled) return null;

  async function handleJoin(e) {
    e.preventDefault();
    setErr('');
    const cleanPhone = normalizePhone(phone);
    if (name.trim().length < 2) return setErr('يرجى كتابة الاسم الكريم.');
    if (!/^05[0-9]{8}$/.test(cleanPhone)) return setErr('يرجى إدخال رقم جوال صحيح (05xxxxxxxx).');

    setBusy(true);
    if (restaurant.queue_geo_enabled && restaurant.lat && restaurant.lng) {
      try {
        const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 8000 }));
        const dist = calcDistanceKm(pos.coords.latitude, pos.coords.longitude, restaurant.lat, restaurant.lng);
        const maxKm = Number(restaurant.queue_max_km) || 1;
        if (dist > maxKm) {
          setBusy(false);
          return setErr(`عذراً، التسجيل في قائمة الانتظار متاح فقط ضمن نطاق ${maxKm} كم من المكان.`);
        }
      } catch {
        setBusy(false);
        return setErr('يرجى السماح بتحديد الموقع للتحقق من قربك من المكان.');
      }
    }

    const { data, error } = await supabase.rpc('join_restaurant_queue', {
      p_restaurant_id: restaurant.id,
      p_section: section,
      p_guests_count: Number(guests) || 2,
      p_customer_name: name.trim(),
      p_customer_phone: cleanPhone,
    });
    setBusy(false);
    if (error) return setErr('تعذّر التسجيل حالياً، حاول مرة أخرى.');
    saveGuestInfo({ name: name.trim(), phone: cleanPhone });
    setTicket(data);
    refreshStatus(data);
  }

  async function handleCancel() {
    if (!ticket?.id || !window.confirm('هل تود إلغاء حجز الانتظار الخاص بك؟')) return;
    await supabase.rpc('cancel_queue_ticket', { p_ticket_id: ticket.id });
    setTicket(null);
  }

  const mins = secondsLeft !== null ? String(Math.floor(secondsLeft / 60)).padStart(2, '0') : '00';
  const secs = secondsLeft !== null ? String(secondsLeft % 60).padStart(2, '0') : '00';

  return (
    <section className="mb-6 rounded-2xl border border-pine/30 bg-white p-4 shadow-sm" dir="rtl">
      {!ticket ? (
        <form onSubmit={handleJoin} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-ink">🪑 حجز انتظار للجلسات</h2>
            <span className="rounded-full bg-pine-soft px-2.5 py-0.5 text-[11px] font-bold text-pine">خدمة فورية</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-bold">
            <button type="button" onClick={() => setSection('families')} className={`rounded-xl py-2 ${section === 'families' ? 'bg-pine text-white' : 'bg-cream text-ink/70'}`}>👨‍👩‍👧‍👦 قسم العوائل</button>
            <button type="button" onClick={() => setSection('singles')} className={`rounded-xl py-2 ${section === 'singles' ? 'bg-pine text-white' : 'bg-cream text-ink/70'}`}>👤 قسم الأفراد / الشباب</button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input type="number" min={1} max={30} value={guests} onChange={(e) => setGuests(e.target.value)} placeholder="العدد" className="rounded-xl border border-line px-3 py-2 text-center font-bold outline-none focus:border-pine" />
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم" className="col-span-2 rounded-xl border border-line px-3 py-2 outline-none focus:border-pine" />
          </div>
          <div className="flex gap-2">
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="رقم الجوال (05xxxxxxxx)" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 outline-none focus:border-pine" dir="ltr" />
            <button type="submit" disabled={busy} className="shrink-0 rounded-xl bg-pine px-4 py-2 text-xs font-bold text-white hover:bg-pine-dark disabled:opacity-50">{busy ? '...' : 'انضم للانتظار'}</button>
          </div>
          {err && <p className="text-xs font-bold text-danger">{err}</p>}
        </form>
      ) : (
        <div className={`rounded-xl p-4 text-center ${ticket.status === 'called' ? 'bg-emerald-50 border-2 border-emerald-500' : 'bg-cream/60'}`}>
          <p className="text-xs font-bold text-ink/60">{ticket.section === 'families' ? 'قسم العوائل' : 'قسم الأفراد / الشباب'} • {ticket.guests_count} ضيوف</p>
          <p className="my-1 font-display text-4xl font-black text-pine">#{ticket.ticket_number}</p>
          {ticket.status === 'called' ? (
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-emerald-700">✨ جلستك جاهزة الآن، تفضّل بالدخول</p>
              <p className="text-xs font-bold text-amber-800">المهلة المتبقية للحضور: <span dir="ltr" className="font-mono text-sm">{mins}:{secs}</span></p>
            </div>
          ) : (
            <p className="text-sm font-bold text-ink">الضيوف المنتظرون قبلك: <span className="text-pine text-base">{aheadCount}</span></p>
          )}
          <button type="button" onClick={handleCancel} className="mt-3 text-xs font-bold text-danger underline">إلغاء الانتظار</button>
        </div>
      )}
    </section>
  );
}
