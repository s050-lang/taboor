'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import RoleGuard from '@/components/RoleGuard';
import OrdersPanel from '@/components/OrdersPanel';
import MenuManager from '@/components/MenuManager';
import QrPanel from '@/components/QrPanel';
import TableQrGenerator from '@/components/TableQrGenerator';

function isWithinWorkingHours(openTime, closeTime) {
  if (!openTime || !closeTime) return false;
  const nowStr = new Date().toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Riyadh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const [nowH, nowM] = nowStr.split(':').map(Number);
  const [openH, openM] = openTime.slice(0, 5).split(':').map(Number);
  const [closeH, closeM] = closeTime.slice(0, 5).split(':').map(Number);

  const nowMins = nowH * 60 + nowM;
  const openMins = openH * 60 + openM;
  const closeMins = closeH * 60 + closeM;

  if (openMins <= closeMins) {
    return nowMins >= openMins && nowMins < closeMins;
  }
  return nowMins >= openMins || nowMins < closeMins;
}

function Dashboard() {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState([]);
  const [rid, setRid] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('orders');
  const [copiedScreen, setCopiedScreen] = useState(false);
  const [savingHours, setSavingHours] = useState(false);
  const [hoursSavedMsg, setHoursSavedMsg] = useState(false);

  useEffect(() => {
    supabase
      .from('restaurants')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at')
      .then(({ data }) => {
        setRestaurants(data || []);
        setRid(data?.[0]?.id ?? null);
        setLoading(false);
      });
  }, [user.id]);

  const restaurant = restaurants.find((r) => r.id === rid);

  useEffect(() => {
    if (!restaurant || !restaurant.auto_schedule) return;

    const syncSchedule = async () => {
      const shouldBeOpen = isWithinWorkingHours(restaurant.open_time, restaurant.close_time);
      if (restaurant.is_open !== shouldBeOpen) {
        const { error } = await supabase
          .from('restaurants')
          .update({ is_open: shouldBeOpen })
          .eq('id', restaurant.id);
        if (!error) {
          setRestaurants((list) =>
            list.map((r) => (r.id === restaurant.id ? { ...r, is_open: shouldBeOpen } : r))
          );
        }
      }
    };

    syncSchedule();
    const interval = setInterval(syncSchedule, 30000);
    return () => clearInterval(interval);
  }, [restaurant?.id, restaurant?.auto_schedule, restaurant?.open_time, restaurant?.close_time, restaurant?.is_open]);

  async function toggleOpen() {
    const nextOpen = !restaurant.is_open;
    const { error } = await supabase
      .from('restaurants')
      .update({ is_open: nextOpen, auto_schedule: false })
      .eq('id', rid);
    if (!error) {
      setRestaurants((list) =>
        list.map((r) => (r.id === rid ? { ...r, is_open: nextOpen, auto_schedule: false } : r))
      );
    }
  }

  async function saveWorkingHours(e) {
    e.preventDefault();
    setSavingHours(true);
    setHoursSavedMsg(false);

    const openTime = restaurant.open_time || '08:00';
    const closeTime = restaurant.close_time || '23:59';
    const autoSched = Boolean(restaurant.auto_schedule);
    const nextOpen = autoSched ? isWithinWorkingHours(openTime, closeTime) : restaurant.is_open;

    const { error } = await supabase
      .from('restaurants')
      .update({
        open_time: openTime,
        close_time: closeTime,
        auto_schedule: autoSched,
        is_open: nextOpen,
      })
      .eq('id', rid);

    setSavingHours(false);
    if (!error) {
      setRestaurants((list) =>
        list.map((r) =>
          r.id === rid
            ? { ...r, open_time: openTime, close_time: closeTime, auto_schedule: autoSched, is_open: nextOpen }
            : r
        )
      );
      setHoursSavedMsg(true);
      setTimeout(() => setHoursSavedMsg(false), 2500);
    }
  }

  function updateLocalField(field, value) {
    setRestaurants((list) => list.map((r) => (r.id === rid ? { ...r, [field]: value } : r)));
  }

  function copyScreenLink() {
    if (!rid) return;
    const url = `${window.location.origin}/screen/${rid}`;
    navigator.clipboard.writeText(url);
    setCopiedScreen(true);
    setTimeout(() => setCopiedScreen(false), 2500);
  }

  if (loading) return <p className="py-12 text-center text-ink/60">جاري التحميل...</p>;
  if (!restaurant) {
    return (
      <p className="rounded-xl border border-dashed border-line p-8 text-center text-ink/60">
        لا يوجد مطعم مرتبط بحسابك بعد. تواصل مع إدارة المنصة.
      </p>
    );
  }

  return (
    <div>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          {restaurants.length > 1 ? (
            <select
              value={rid}
              onChange={(e) => setRid(e.target.value)}
              className="rounded-xl border border-line bg-white px-3 py-2 font-display text-xl font-bold"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} {r.branch_name ? `— ${r.branch_name}` : ''}
                </option>
              ))}
            </select>
          ) : (
            <h1 className="font-display text-2xl font-bold">
              {restaurant.name}
              {restaurant.branch_name && <span className="text-ink/60"> — {restaurant.branch_name}</span>}
            </h1>
          )}
          {!restaurant.is_active && <p className="mt-1 text-sm text-danger">هذا المطعم موقوف من إدارة المنصة.</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/screen/${rid}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold text-ink hover:bg-cream transition"
          >
            📺 شاشة الطلبات (TV)
          </a>

          <button
            type="button"
            onClick={copyScreenLink}
            className="rounded-full border border-line bg-white px-3 py-2 text-xs font-medium text-ink/70 hover:text-ink transition"
            title="نسخ رابط الشاشة لعرضه على التلفاز أو الآيباد"
          >
            {copiedScreen ? '✓ تم نسخ الرابط' : 'نسخ رابط الشاشة'}
          </button>

          <button
            onClick={toggleOpen}
            className={`rounded-full px-5 py-2 font-bold ${
              restaurant.is_open ? 'bg-pine text-white' : 'bg-line text-ink/70'
            }`}
          >
            {restaurant.is_open ? 'مفتوح — اضغط للإغلاق' : 'مغلق — اضغط للفتح'}
          </button>
        </div>
      </header>

      <form
        onSubmit={saveWorkingHours}
        className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3.5 text-sm shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 font-bold text-ink">
            <input
              type="checkbox"
              checked={Boolean(restaurant.auto_schedule)}
              onChange={(e) => updateLocalField('auto_schedule', e.target.checked)}
              className="h-4 w-4 accent-pine"
            />
            <span>فتح وإغلاق تلقائي</span>
          </label>

          <div className="flex items-center gap-1.5 text-xs text-ink/70">
            <span>من:</span>
            <input
              type="time"
              value={(restaurant.open_time || '08:00').slice(0, 5)}
              onChange={(e) => updateLocalField('open_time', e.target.value)}
              className="rounded-lg border border-line bg-cream/40 px-2 py-1 font-bold text-ink"
              dir="ltr"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink/70">
            <span>إلى:</span>
            <input
              type="time"
              value={(restaurant.close_time || '23:59').slice(0, 5)}
              onChange={(e) => updateLocalField('close_time', e.target.value)}
              className="rounded-lg border border-line bg-cream/40 px-2 py-1 font-bold text-ink"
              dir="ltr"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hoursSavedMsg && <span className="text-xs font-bold text-emerald-700">✓ تم حفظ الأوقات</span>}
          <button
            type="submit"
            disabled={savingHours}
            className="rounded-xl bg-pine/10 px-3.5 py-1.5 text-xs font-bold text-pine hover:bg-pine/20 disabled:opacity-50"
          >
            {savingHours ? 'جاري الحفظ...' : 'حفظ الساعات'}
          </button>
        </div>
      </form>

      <div className="mb-6 flex gap-2 border-b border-line">
        {[
          ['orders', 'الطلبات'],
          ['menu', 'المنيو'],
          ['qr', 'رمز QR'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-4 py-2 font-medium ${
              tab === key ? 'border-pine text-pine' : 'border-transparent text-ink/60'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'orders' && <OrdersPanel restaurantId={rid} />}
      {tab === 'menu' && <MenuManager restaurantId={rid} />}
      {tab === 'qr' && (
        <div className="space-y-6">
          <TableQrGenerator restaurant={restaurant} />
          <QrPanel restaurant={restaurant} />
        </div>
      )}
    </div>
  );
}

export default function RestaurantDashboardPage() {
  return (
    <RoleGuard roles={['restaurant']}>
      <Dashboard />
    </RoleGuard>
  );
}
