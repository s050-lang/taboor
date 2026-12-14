'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import RoleGuard from '@/components/RoleGuard';
import OrdersPanel from '@/components/OrdersPanel';
import MenuManager from '@/components/MenuManager';
import QrPanel from '@/components/QrPanel';
import TableQrGenerator from '@/components/TableQrGenerator';
function Dashboard() {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState([]);
  const [rid, setRid] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('orders');
  const [copiedScreen, setCopiedScreen] = useState(false);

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

  async function toggleOpen() {
    const { error } = await supabase.from('restaurants').update({ is_open: !restaurant.is_open }).eq('id', rid);
    if (!error) setRestaurants((list) => list.map((r) => (r.id === rid ? { ...r, is_open: !r.is_open } : r)));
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
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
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
)}}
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
