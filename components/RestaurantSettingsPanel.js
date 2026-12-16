'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/format';

function parseGoogleMapsCoords(input) {
  const match = String(input).match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
  return match ? { lat: parseFloat(match[1]), lng: parseFloat(match[2]) } : null;
}

export default function RestaurantSettingsPanel({ restaurant, onUpdate }) {
  const minPrep = Number(restaurant?.min_prep_time) || 5;
  const [prepTime, setPrepTime] = useState(Math.max(minPrep, Number(restaurant?.prep_time_minutes) || 15));
  const [rejectLimit, setRejectLimit] = useState(Number(restaurant?.auto_reject_no_show_limit) || 0);
  const [queueEnabled, setQueueEnabled] = useState(Boolean(restaurant?.queue_enabled));
  const [graceMins, setGraceMins] = useState(Number(restaurant?.queue_grace_minutes) || 5);
  const [geoEnabled, setGeoEnabled] = useState(Boolean(restaurant?.queue_geo_enabled));
  const [maxKm, setMaxKm] = useState(Number(restaurant?.queue_max_km) || 1);
  const [coords, setCoords] = useState({ lat: restaurant?.lat || '', lng: restaurant?.lng || '' });
  const [mapInput, setMapInput] = useState(restaurant?.lat && restaurant?.lng ? `${restaurant.lat}, ${restaurant.lng}` : '');
  const [unblockInput, setUnblockInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const unblockedList = Array.isArray(restaurant?.unblocked_phones) ? restaurant.unblocked_phones : [];

  function detectMyLocation() {
    if (!navigator.geolocation) return alert('المتصفح لا يدعم تحديد الموقع.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        setMapInput(`${lat}, ${lng}`);
      },
      () => alert('يرجى السماح بالوصول للموقع من إعدادات المتصفح.')
    );
  }

  async function handleSave(e) {
    e.preventDefault();
    const parsed = parseGoogleMapsCoords(mapInput);
    const finalLat = parsed ? parsed.lat : coords.lat ? Number(coords.lat) : null;
    const finalLng = parsed ? parsed.lng : coords.lng ? Number(coords.lng) : null;

    if (queueEnabled && geoEnabled && (!finalLat || !finalLng)) {
      return alert('يرجى تحديد موقع المكان على الخريطة أو لصق رابط خرائط جوجل لتفعيل النطاق الجغرافي.');
    }

    setSaving(true);
    setMsg('');
    const safePrep = Math.max(minPrep, Math.min(120, Number(prepTime) || 15));
    const updates = {
      prep_time_minutes: safePrep,
      auto_reject_no_show_limit: Math.max(0, Math.min(20, Number(rejectLimit) || 0)),
      queue_enabled: queueEnabled,
      queue_grace_minutes: Math.max(1, Math.min(30, Number(graceMins) || 5)),
      queue_geo_enabled: geoEnabled,
      queue_max_km: Math.max(0.1, Math.min(100, Number(maxKm) || 1)),
      lat: finalLat,
      lng: finalLng,
    };
    const { error } = await supabase.from('restaurants').update(updates).eq('id', restaurant.id);
    setSaving(false);
    if (!error) {
      setPrepTime(safePrep);
      onUpdate?.({ ...restaurant, ...updates });
      setMsg('✓ تم حفظ الإعدادات بنجاح');
      setTimeout(() => setMsg(''), 2500);
    }
  }

  async function handleUnblock(e) {
    e.preventDefault();
    const phone = normalizePhone(unblockInput);
    if (!/^05[0-9]{8}$/.test(phone)) return alert('أدخل رقم جوال صحيح يبدأ بـ 05');
    if (unblockedList.includes(phone)) { setUnblockInput(''); return; }
    const nextList = [...unblockedList, phone];
    const { error } = await supabase.from('restaurants').update({ unblocked_phones: nextList }).eq('id', restaurant.id);
    if (!error) {
      onUpdate?.({ ...restaurant, unblocked_phones: nextList });
      setUnblockInput('');
      setMsg(`✓ تم رفع الحظر عن ${phone}`);
      setTimeout(() => setMsg(''), 2500);
    }
  }

  return (
    <div className="space-y-5" dir="rtl">
      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h3 className="font-bold text-ink">⚙️ إعدادات التشغيل الذكي</h3>
          {msg && <span className="text-xs font-bold text-emerald-700">{msg}</span>}
        </div>

        <div className="rounded-xl bg-cream/50 p-3.5">
          <label className="block text-sm font-bold text-ink">⏱️ وقت التحضير التقديري (بالدقائق)</label>
          <p className="mb-2 text-xs text-ink/60">الحد الأدنى المسموح حالياً: {minPrep} دقيقة.</p>
          <input type="number" min={minPrep} max={120} value={prepTime} onChange={(e) => setPrepTime(e.target.value)} className="w-28 rounded-xl border border-line bg-white px-3 py-2 text-center font-bold outline-none focus:border-pine" dir="ltr" />
        </div>

        <div className="rounded-xl bg-cream/50 p-3.5">
          <label className="block text-sm font-bold text-ink">🚫 الرفض الفوري لتكرار عدم الاستلام</label>
          <p className="mb-2 text-xs text-ink/60">إلغاء الطلب تلقائياً عند تكرار عدم الاستلام بهذا العدد (0 لإيقافه):</p>
          <div className="flex items-center gap-2">
            <input type="number" min={0} max={20} value={rejectLimit} onChange={(e) => setRejectLimit(e.target.value)} className="w-24 rounded-xl border border-line bg-white px-3 py-2 text-center font-bold outline-none focus:border-pine" dir="ltr" />
            <span className="text-xs text-ink/70">مرات متتالية</span>
          </div>
        </div>

        <div className="rounded-xl bg-cream/50 p-3.5 space-y-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-ink">
            <input type="checkbox" checked={queueEnabled} onChange={(e) => setQueueEnabled(e.target.checked)} className="h-4 w-4 accent-pine" />
            <span>🪑 تفعيل قائمة الانتظار للجلسات (عوائل / شباب)</span>
          </label>
          {queueEnabled && (
            <div className="space-y-3 border-t border-line/60 pt-2.5 text-xs">
              <div className="flex items-center gap-2 text-ink/80">
                <span>مهلة حضور الضيف عند جاهزية جلسته:</span>
                <input type="number" min={1} max={30} value={graceMins} onChange={(e) => setGraceMins(e.target.value)} className="w-20 rounded-lg border border-line bg-white px-2 py-1 text-center font-bold text-ink" dir="ltr" />
                <span>دقائق</span>
              </div>

              <label className="flex cursor-pointer items-center gap-2 font-bold text-ink">
                <input type="checkbox" checked={geoEnabled} onChange={(e) => setGeoEnabled(e.target.checked)} className="h-4 w-4 accent-pine" />
                <span>📍 اشتراط التواجد بالقرب من المكان للدخول في قائمة الانتظار</span>
              </label>

              {geoEnabled && (
                <div className="space-y-2 rounded-xl border border-line bg-white p-3">
                  <div className="flex items-center gap-2">
                    <span>المسافة المسموحة:</span>
                    <input type="number" step="0.1" min="0.1" max="100" value={maxKm} onChange={(e) => setMaxKm(e.target.value)} className="w-20 rounded-lg border border-line px-2 py-1 text-center font-bold" dir="ltr" />
                    <span>كم</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input type="text" value={mapInput} onChange={(e) => setMapInput(e.target.value)} placeholder="الصق رابط خرائط جوجل أو الإحداثيات..." className="min-w-0 flex-1 rounded-lg border border-line px-2.5 py-1.5 text-xs" dir="ltr" />
                    <button type="button" onClick={detectMyLocation} className="shrink-0 rounded-lg bg-pine/10 px-3 py-1.5 font-bold text-pine hover:bg-pine/20">📍 موقعي الحالي</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <button type="submit" disabled={saving} className="w-full rounded-xl bg-pine py-2.5 text-sm font-bold text-white hover:bg-pine-dark disabled:opacity-50">
          {saving ? 'جاري الحفظ...' : '✓ حفظ الإعدادات'}
        </button>
      </form>

      <form onSubmit={handleUnblock} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h4 className="text-sm font-bold text-ink">🔓 رفع الحظر عن رقم جوال</h4>
        <div className="mt-2 flex gap-2">
          <input type="tel" value={unblockInput} onChange={(e) => setUnblockInput(e.target.value)} placeholder="05xxxxxxxx" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-pine" dir="ltr" />
          <button type="submit" className="shrink-0 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white">رفع الحظر</button>
        </div>
        {unblockedList.length > 0 && <p className="mt-2 text-[11px] text-ink/60">المستثنون: {unblockedList.join(' ، ')}</p>}
      </form>
    </div>
  );
}
