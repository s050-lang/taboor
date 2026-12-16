'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/format';

function parseGoogleMapsCoords(input) {
  const match = String(input || '').match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
  return match ? { lat: parseFloat(match[1]), lng: parseFloat(match[2]) } : null;
}

export default function RestaurantSettingsPanel({ restaurant, onUpdate }) {
  const minPrep =
    Number(restaurant?.min_prep_time_minutes ?? restaurant?.min_prep_time) || 5;

  const [prepTime, setPrepTime] = useState(
    Math.max(minPrep, Number(restaurant?.prep_time_minutes) || 15)
  );
  const [rejectLimit, setRejectLimit] = useState(
    Number(restaurant?.auto_reject_no_show_limit) || 0
  );
  const [queueEnabled, setQueueEnabled] = useState(Boolean(restaurant?.queue_enabled));
  const [graceMins, setGraceMins] = useState(
    Number(restaurant?.queue_grace_minutes) || 5
  );
  const [geoEnabled, setGeoEnabled] = useState(Boolean(restaurant?.queue_geo_enabled));
  const [maxKm, setMaxKm] = useState(Number(restaurant?.queue_max_km) || 1);
  const [coords, setCoords] = useState({
    lat: restaurant?.lat ?? '',
    lng: restaurant?.lng ?? '',
  });
  const [mapInput, setMapInput] = useState(
    restaurant?.lat && restaurant?.lng ? `${restaurant.lat}, ${restaurant.lng}` : ''
  );
  const [unblockInput, setUnblockInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null); // { type: 'ok' | 'err', text: string }

  useEffect(() => {
    const nextMin =
      Number(restaurant?.min_prep_time_minutes ?? restaurant?.min_prep_time) || 5;
    setPrepTime(Math.max(nextMin, Number(restaurant?.prep_time_minutes) || 15));
    setRejectLimit(Number(restaurant?.auto_reject_no_show_limit) || 0);
    setQueueEnabled(Boolean(restaurant?.queue_enabled));
    setGraceMins(Number(restaurant?.queue_grace_minutes) || 5);
    setGeoEnabled(Boolean(restaurant?.queue_geo_enabled));
    setMaxKm(Number(restaurant?.queue_max_km) || 1);
    setCoords({ lat: restaurant?.lat ?? '', lng: restaurant?.lng ?? '' });
    setMapInput(
      restaurant?.lat && restaurant?.lng ? `${restaurant.lat}, ${restaurant.lng}` : ''
    );
  }, [restaurant]);

  const unblockedList = Array.isArray(restaurant?.unblocked_phones)
    ? restaurant.unblocked_phones
    : [];

  function showNotice(type, text) {
    setStatusBanner({ type, text });
    setTimeout(() => setStatusBanner(null), 3000);
  }

  function detectMyLocation() {
    if (!navigator.geolocation) {
      showNotice('err', 'المتصفح لا يدعم تحديد الموقع.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        setMapInput(`${lat}, ${lng}`);
        showNotice('ok', 'تم تحديد موقعك الحالي بنجاح.');
      },
      () => showNotice('err', 'يرجى السماح بالوصول للموقع من إعدادات المتصفح.')
    );
  }

  async function handleSave(e) {
    e.preventDefault();
    const parsed = parseGoogleMapsCoords(mapInput);
    const finalLat = parsed ? parsed.lat : coords.lat !== '' ? Number(coords.lat) : null;
    const finalLng = parsed ? parsed.lng : coords.lng !== '' ? Number(coords.lng) : null;

    if (queueEnabled && geoEnabled && (!finalLat || !finalLng)) {
      showNotice(
        'err',
        'يرجى تحديد موقع المكان على الخريطة أو لصق الإحداثيات لتفعيل النطاق الجغرافي.'
      );
      return;
    }

    setSaving(true);
    const safePrep = Math.max(minPrep, Math.min(120, Number(prepTime) || minPrep));

    const updates = {
      prep_time_minutes: safePrep,
      min_prep_time_minutes: minPrep,
      auto_reject_no_show_limit: Math.max(0, Math.min(20, Number(rejectLimit) || 0)),
      queue_enabled: queueEnabled,
      queue_grace_minutes: Math.max(1, Math.min(30, Number(graceMins) || 5)),
      queue_geo_enabled: geoEnabled,
      queue_max_km: Math.max(0.1, Math.min(100, Number(maxKm) || 1)),
      lat: finalLat,
      lng: finalLng,
    };

    const { error } = await supabase
      .from('restaurants')
      .update(updates)
      .eq('id', restaurant.id);

    setSaving(false);

    if (error) {
      showNotice('err', 'تعذّر حفظ الإعدادات، حاول مرة أخرى.');
      return;
    }

    setPrepTime(safePrep);
    onUpdate?.({ ...restaurant, ...updates });
    showNotice('ok', '✓ تم حفظ الإعدادات بنجاح');
  }

  async function handleUnblock(e) {
    e.preventDefault();
    const phone = normalizePhone(unblockInput);
    if (!/^05[0-9]{8}$/.test(phone)) {
      showNotice('err', 'أدخل رقم جوال صحيح يبدأ بـ 05.');
      return;
    }
    if (unblockedList.includes(phone)) {
      setUnblockInput('');
      return;
    }

    const nextList = [...unblockedList, phone];
    const { error } = await supabase
      .from('restaurants')
      .update({ unblocked_phones: nextList })
      .eq('id', restaurant.id);

    if (error) {
      showNotice('err', 'تعذّر رفع الحظر حاليًا.');
      return;
    }

    onUpdate?.({ ...restaurant, unblocked_phones: nextList });
    setUnblockInput('');
    showNotice('ok', `✓ تم رفع الحظر عن ${phone}`);
  }

  return (
    <div className="space-y-5" dir="rtl">
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <h3 className="font-bold text-ink">⚙️ إعدادات التشغيل الذكي</h3>
          {statusBanner && (
            <span
              className={`text-xs font-bold ${
                statusBanner.type === 'ok' ? 'text-emerald-700' : 'text-danger'
              }`}
            >
              {statusBanner.text}
            </span>
          )}
        </div>

        {/* وقت التحضير التقديري */}
        <div className="space-y-2 rounded-xl bg-cream/50 p-3.5">
          <label className="block text-sm font-bold text-ink">
            ⏱️ وقت التحضير المتوقع (بالدقائق)
          </label>
          <p className="text-xs text-ink/65">
            الحد الأدنى المسموح حاليًا: <strong className="text-ink">{minPrep}</strong> دقيقة.
            يتم رفع الوقت تلقائيًا عند تكرار عدم الاستلام في الوقت، ويعود تدريجيًا عند تحسن التسليم.
          </p>
          <input
            type="number"
            min={minPrep}
            max={120}
            value={prepTime}
            onChange={(e) => setPrepTime(e.target.value)}
            className="w-28 rounded-xl border border-line bg-white px-3 py-2 text-center font-bold outline-none focus:border-pine"
            dir="ltr"
          />
        </div>

        {/* الرفض الفوري لتكرار عدم الاستلام */}
        <div className="space-y-2 rounded-xl bg-cream/50 p-3.5">
          <label className="block text-sm font-bold text-ink">
            🚫 الرفض الفوري لتكرار عدم الاستلام
          </label>
          <p className="text-xs text-ink/65">
            إلغاء الطلب تلقائيًا عند تكرار عدم الاستلام بهذا العدد (0 لإيقافه):
          </p>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={20}
              value={rejectLimit}
              onChange={(e) => setRejectLimit(e.target.value)}
              className="w-24 rounded-xl border border-line bg-white px-3 py-2 text-center font-bold outline-none focus:border-pine"
              dir="ltr"
            />
            <span className="text-xs text-ink/70">مرات متتالية</span>
          </div>
        </div>

        {/* قائمة الانتظار للجلسات */}
        <div className="space-y-3 rounded-xl bg-cream/50 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-ink">
            <input
              type="checkbox"
              checked={queueEnabled}
              onChange={(e) => setQueueEnabled(e.target.checked)}
              className="h-4 w-4 accent-pine"
            />
            <span>🪑 تفعيل قائمة الانتظار للجلسات (عوائل / شباب)</span>
          </label>

          {queueEnabled && (
            <div className="space-y-3 border-t border-line/60 pt-2.5 text-xs">
              <div className="flex items-center gap-2 text-ink/80">
                <span>مهلة حضور الضيف عند جاهزية جلسته:</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={graceMins}
                  onChange={(e) => setGraceMins(e.target.value)}
                  className="w-20 rounded-lg border border-line bg-white px-2 py-1 text-center font-bold text-ink"
                  dir="ltr"
                />
                <span>دقائق</span>
              </div>

              <label className="flex cursor-pointer items-center gap-2 font-bold text-ink">
                <input
                  type="checkbox"
                  checked={geoEnabled}
                  onChange={(e) => setGeoEnabled(e.target.checked)}
                  className="h-4 w-4 accent-pine"
                />
                <span>📍 اشتراط التواجد بالقرب من المكان للدخول في قائمة الانتظار</span>
              </label>

              {geoEnabled && (
                <div className="space-y-2 rounded-xl border border-line bg-white p-3">
                  <div className="flex items-center gap-2">
                    <span>المسافة المسموحة:</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="100"
                      value={maxKm}
                      onChange={(e) => setMaxKm(e.target.value)}
                      className="w-20 rounded-lg border border-line px-2 py-1 text-center font-bold"
                      dir="ltr"
                    />
                    <span>كم</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={mapInput}
                      onChange={(e) => setMapInput(e.target.value)}
                      placeholder="الصق رابط خرائط جوجل أو الإحداثيات..."
                      className="min-w-0 flex-1 rounded-lg border border-line px-2.5 py-1.5 text-xs"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={detectMyLocation}
                      className="shrink-0 rounded-lg bg-pine/10 px-3 py-1.5 font-bold text-pine hover:bg-pine/20"
                    >
                      📍 موقعي الحالي
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-pine py-2.5 text-sm font-bold text-white transition hover:bg-pine-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'جاري الحفظ...' : '✓ حفظ الإعدادات'}
        </button>
      </form>

      {/* رفع الحظر عن رقم جوال */}
      <form
        onSubmit={handleUnblock}
        className="rounded-2xl border border-line bg-white p-5 shadow-sm"
      >
        <h4 className="text-sm font-bold text-ink">🔓 رفع الحظر عن رقم جوال</h4>
        <div className="mt-2 flex gap-2">
          <input
            type="tel"
            value={unblockInput}
            onChange={(e) => setUnblockInput(e.target.value)}
            placeholder="05xxxxxxxx"
            className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-pine"
            dir="ltr"
          />
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white"
          >
            رفع الحظر
          </button>
        </div>
        {unblockedList.length > 0 && (
          <p className="mt-2 text-[11px] text-ink/60">
            المستثنون: {unblockedList.join(' ، ')}
          </p>
        )}
      </form>
    </div>
  );
}
