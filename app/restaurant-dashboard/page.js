'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import RoleGuard from '@/components/RoleGuard';
import OrdersPanel from '@/components/OrdersPanel';
import MenuManager from '@/components/MenuManager';
import QrPanel from '@/components/QrPanel';
import TableQrGenerator from '@/components/TableQrGenerator';
import PromoManager from '@/components/PromoManager';
import ServiceOptionsManager from '@/components/ServiceOptionsManager';
import RestaurantLogoUploader from '@/components/RestaurantLogoUploader';
import RestaurantSettingsPanel from '@/components/RestaurantSettingsPanel';
import QueueManagerPanel from '@/components/QueueManagerPanel';

const ACTIVE_ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'ready'];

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

  // يدعم الدوام الذي يمتد إلى ما بعد منتصف الليل
  return nowMins >= openMins || nowMins < closeMins;
}

async function copyTextSafely(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.position = 'absolute';
  input.style.left = '-9999px';
  document.body.appendChild(input);
  input.select();
  document.execCommand('copy');
  document.body.removeChild(input);
}

function CountBadge({ count, isActive }) {
  const safe = Math.max(0, Number(count) || 0);
  if (safe <= 0) return null;

  return (
    <span
      className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-black leading-none ${
        isActive ? 'bg-pine text-white' : 'bg-amber-600 text-white'
      }`}
    >
      {safe > 99 ? '99+' : safe}
    </span>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState([]);
  const [rid, setRid] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('orders');
  const [ordersCount, setOrdersCount] = useState(0);
  const [queueCount, setQueueCount] = useState(0);
  const [copiedScreen, setCopiedScreen] = useState(false);
  const [savingHours, setSavingHours] = useState(false);
  const [hoursSavedMsg, setHoursSavedMsg] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;

    setLoading(true);
    supabase
      .from('restaurants')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at')
      .then(({ data }) => {
        if (!active) return;
        const list = data || [];
        setRestaurants(list);
        setRid((prev) =>
          list.some((item) => item.id === prev) ? prev : list[0]?.id ?? null
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const restaurant = useMemo(
    () => restaurants.find((r) => r.id === rid) || null,
    [restaurants, rid]
  );

  const loadLiveCounts = useCallback(async () => {
    if (!rid) {
      setOrdersCount(0);
      setQueueCount(0);
      return;
    }

    const [{ count: oCount, error: oErr }, { count: qCount, error: qErr }] =
      await Promise.all([
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', rid)
          .in('status', ACTIVE_ORDER_STATUSES),
        supabase
          .from('queue_tickets')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', rid)
          .in('status', ['waiting', 'called']),
      ]);

    if (!oErr) {
      setOrdersCount(Number(oCount) || 0);
    }
    if (!qErr) {
      setQueueCount(Number(qCount) || 0);
    }
  }, [rid]);

  useEffect(() => {
    if (!rid) return;

    loadLiveCounts();
    const poll = setInterval(loadLiveCounts, 6000);

    const channel = supabase
      .channel(`dashboard-badges-${rid}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${rid}`,
        },
        () => loadLiveCounts()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'queue_tickets',
          filter: `restaurant_id=eq.${rid}`,
        },
        () => loadLiveCounts()
      )
      .subscribe();

    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [rid, loadLiveCounts]);

  function updateRestaurantById(targetId, patch) {
    setRestaurants((list) =>
      list.map((r) => {
        if (r.id !== targetId) return r;
        const nextPatch = typeof patch === 'function' ? patch(r) : patch;
        return { ...r, ...nextPatch };
      })
    );
  }

  useEffect(() => {
    if (!rid || !restaurant?.auto_schedule) return;

    let cancelled = false;

    async function syncScheduleState() {
      const shouldBeOpen = isWithinWorkingHours(
        restaurant.open_time,
        restaurant.close_time
      );
      if (cancelled || restaurant.is_open === shouldBeOpen) return;

      const { error } = await supabase
        .from('restaurants')
        .update({ is_open: shouldBeOpen })
        .eq('id', rid);

      if (!error && !cancelled) {
        updateRestaurantById(rid, { is_open: shouldBeOpen });
      }
    }

    syncScheduleState();
    const interval = setInterval(syncScheduleState, 60000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [
    rid,
    restaurant?.auto_schedule,
    restaurant?.open_time,
    restaurant?.close_time,
    restaurant?.is_open,
  ]);

  async function toggleOpen() {
    if (!restaurant || !rid) return;
    const nextOpen = !restaurant.is_open;

    const { error } = await supabase
      .from('restaurants')
      .update({ is_open: nextOpen, auto_schedule: false })
      .eq('id', rid);

    if (!error) {
      updateRestaurantById(rid, { is_open: nextOpen, auto_schedule: false });
    }
  }

  async function saveWorkingHours(e) {
    e.preventDefault();
    if (!restaurant || !rid || savingHours) return;

    setSavingHours(true);
    setHoursSavedMsg(false);

    const openTime = restaurant.open_time || '08:00';
    const closeTime = restaurant.close_time || '23:59';
    const autoSched = Boolean(restaurant.auto_schedule);
    const nextOpen = autoSched
      ? isWithinWorkingHours(openTime, closeTime)
      : restaurant.is_open;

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
      updateRestaurantById(rid, {
        open_time: openTime,
        close_time: closeTime,
        auto_schedule: autoSched,
        is_open: nextOpen,
      });
      setHoursSavedMsg(true);
      setTimeout(() => setHoursSavedMsg(false), 2500);
    }
  }

  async function copyScreenLink() {
    if (!rid) return;
    try {
      await copyTextSafely(`${window.location.origin}/screen/${rid}`);
      setCopiedScreen(true);
      setTimeout(() => setCopiedScreen(false), 2500);
    } catch {
      // تجاهل خطأ النسخ بصمت دون تعطيل الواجهة
    }
  }

  const tabs = useMemo(() => {
    const baseTabs = [
      { key: 'orders', label: 'الطلبات', count: ordersCount },
    ];
    if (restaurant?.queue_enabled) {
      baseTabs.push({
        key: 'queue',
        label: '🪑 قائمة الانتظار',
        count: queueCount,
      });
    }
    baseTabs.push(
      { key: 'menu', label: 'المنيو' },
      { key: 'promos', label: 'الكوبونات' },
      { key: 'services', label: '🔔 خدمات الطاولة' },
      { key: 'settings', label: '⚙️ الإعدادات' },
      { key: 'qr', label: 'رمز QR' }
    );
    return baseTabs;
  }, [restaurant?.queue_enabled, ordersCount, queueCount]);

  if (loading) {
    return <p className="py-12 text-center text-ink/60">جاري التحميل...</p>;
  }

  if (!restaurant) {
    return (
      <p className="rounded-xl border border-dashed border-line p-8 text-center text-ink/60">
        لا يوجد مكان مرتبط بحسابك بعد.
      </p>
    );
  }

  return (
    <div>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <RestaurantLogoUploader
            restaurant={restaurant}
            onUpdated={(url) => updateRestaurantById(rid, { logo_url: url })}
          />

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
                {restaurant.branch_name && (
                  <span className="text-ink/60"> — {restaurant.branch_name}</span>
                )}
              </h1>
            )}

            {!restaurant.is_active && (
              <p className="mt-1 text-sm text-danger">
                هذا المكان موقوف من إدارة المنصة.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/screen/${rid}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold text-ink transition hover:bg-cream"
          >
            📺 شاشة الطلبات (TV)
          </a>

          <button
            type="button"
            onClick={copyScreenLink}
            className="rounded-full border border-line bg-white px-3 py-2 text-xs font-medium text-ink/70 transition hover:text-ink"
          >
            {copiedScreen ? '✓ تم نسخ الرابط' : 'نسخ رابط الشاشة'}
          </button>

          <button
            type="button"
            onClick={toggleOpen}
            className={`rounded-full px-5 py-2 font-bold transition ${
              restaurant.is_open
                ? 'bg-pine text-white'
                : 'bg-line text-ink/70'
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
              onChange={(e) =>
                updateRestaurantById(rid, { auto_schedule: e.target.checked })
              }
              className="h-4 w-4 accent-pine"
            />
            <span>فتح وإغلاق تلقائي</span>
          </label>

          <div className="flex items-center gap-1.5 text-xs text-ink/70">
            <span>من:</span>
            <input
              type="time"
              value={(restaurant.open_time || '08:00').slice(0, 5)}
              onChange={(e) =>
                updateRestaurantById(rid, { open_time: e.target.value })
              }
              className="rounded-lg border border-line bg-cream/40 px-2 py-1 font-bold text-ink"
              dir="ltr"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink/70">
            <span>إلى:</span>
            <input
              type="time"
              value={(restaurant.close_time || '23:59').slice(0, 5)}
              onChange={(e) =>
                updateRestaurantById(rid, { close_time: e.target.value })
              }
              className="rounded-lg border border-line bg-cream/40 px-2 py-1 font-bold text-ink"
              dir="ltr"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hoursSavedMsg && (
            <span className="text-xs font-bold text-emerald-700">
              ✓ تم حفظ الأوقات
            </span>
          )}

          <button
            type="submit"
            disabled={savingHours}
            className="rounded-xl bg-pine/10 px-3.5 py-1.5 text-xs font-bold text-pine transition hover:bg-pine/20 disabled:opacity-50"
          >
            {savingHours ? 'جاري الحفظ...' : 'حفظ الساعات'}
          </button>
        </div>
      </form>

      <div className="mb-6 flex flex-wrap gap-2 border-b border-line">
        {tabs.map((item) => {
          const isActive = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2 font-medium transition ${
                isActive
                  ? 'border-pine text-pine'
                  : 'border-transparent text-ink/60 hover:text-ink'
              }`}
            >
              <span>{item.label}</span>
              <CountBadge count={item.count} isActive={isActive} />
            </button>
          );
        })}
      </div>

      {tab === 'orders' && <OrdersPanel restaurantId={rid} />}
      {tab === 'queue' && <QueueManagerPanel restaurant={restaurant} />}
      {tab === 'menu' && <MenuManager restaurantId={rid} />}
      {tab === 'promos' && <PromoManager restaurantId={rid} />}
      {tab === 'services' && (
        <ServiceOptionsManager
          restaurant={restaurant}
          onUpdate={(updated) => updateRestaurantById(rid, updated)}
        />
      )}
      {tab === 'settings' && (
        <RestaurantSettingsPanel
          restaurant={restaurant}
          onUpdate={(updated) => updateRestaurantById(rid, updated)}
        />
      )}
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
