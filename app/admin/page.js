'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import RoleGuard from '@/components/RoleGuard';
import PartnerRequestsPanel from '@/components/PartnerRequestsPanel';
import { formatDateTime, formatPrice, normalizePhone, STATUS_LABELS } from '@/lib/format';

const field = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 outline-none focus:border-pine';
const emptyForm = { name: '', branch_name: '', address: '', city: '', logo_url: '', owner_email: '' };

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-sm text-ink/60">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold text-pine">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink/50">{hint}</p>}
    </div>
  );
}

function AdminPanel() {
  const [stats, setStats] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const formRef = useRef(null);

  const load = useCallback(async () => {
    const [s, r, o] = await Promise.all([
      supabase.rpc('admin_stats'),
      supabase.from('restaurants').select('*, owner:profiles(full_name, phone)').order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('id, order_number, status, total, created_at, restaurants(name, branch_name)')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);
    if (s.error) setError('تعذّر تحميل الإحصائيات. تأكد من تنفيذ ملف schema_phase3.sql.');
    else setStats(s.data);
    setRestaurants(r.data || []);
    setOrders(o.data || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function handleSelectPartner(req) {
    const cleanPhone = normalizePhone(req.phone || '');
    const generatedEmail = /^05\d{8}$/.test(cleanPhone) ? `taboor.${cleanPhone}@gmail.com` : '';

    setError('');
    setSuccess('تمت تعبئة بيانات المطعم في النموذج بالأسفل. راجعها واضغط "إضافة المطعم".');
    setForm({
      ...emptyForm,
      name: req.restaurant_name || '',
      branch_name: req.branch_name || '',
      city: req.city || '',
      address: req.notes || '',
      owner_email: generatedEmail,
    });

    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function addRestaurant(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    const { error } = await supabase.rpc('admin_create_restaurant', {
      p_name: form.name,
      p_branch_name: form.branch_name,
      p_address: form.address,
      p_city: form.city,
      p_logo_url: form.logo_url,
      p_owner_email: form.owner_email,
    });
    if (error) setError(error.message);
    else {
      setSuccess('تمت إضافة المطعم وربطه بصاحبه. يحتاج صاحب المطعم لإعادة تحميل الصفحة ليظهر له رابط لوحة المطعم.');
      setForm(emptyForm);
      await load();
    }
    setBusy(false);
  }

  async function toggleActive(r) {
    const { error } = await supabase.from('restaurants').update({ is_active: !r.is_active }).eq('id', r.id);
    if (error) setError('تعذّر تغيير حالة المطعم.');
    else {
      setRestaurants((list) => list.map((x) => (x.id === r.id ? { ...x, is_active: !r.is_active } : x)));
      load();
    }
  }

  return (
    <div className="space-y-10">
      <h1 className="font-display text-3xl font-bold">لوحة الإدارة</h1>

      {error && <p className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="المطاعم" value={stats?.restaurants_total ?? '—'} hint={stats ? `${stats.restaurants_active} مفعّل` : ''} />
        <Stat label="إجمالي الطلبات" value={stats?.orders_total ?? '—'} />
        <Stat label="الطلبات المكتملة" value={stats?.orders_completed ?? '—'} />
        <Stat label="إجمالي المبيعات" value={stats ? formatPrice(stats.sales_total) : '—'} hint="من الطلبات المكتملة" />
      </section>

      <PartnerRequestsPanel onSelectPartner={handleSelectPartner} />

      <section className="grid gap-8 lg:grid-cols-[340px_1fr]">
        <form ref={formRef} onSubmit={addRestaurant} className="h-fit space-y-3 rounded-2xl border border-line bg-white p-4">
          <h2 className="font-display text-xl font-bold">إضافة مطعم جديد</h2>
          <input className={field} placeholder="اسم المطعم" required value={form.name} onChange={set('name')} />
          <input className={field} placeholder="اسم الفرع (مثال: الملقا)" value={form.branch_name} onChange={set('branch_name')} />
          <input className={field} placeholder="العنوان" value={form.address} onChange={set('address')} />
          <input className={field} placeholder="المدينة" value={form.city} onChange={set('city')} />
          <input className={field} placeholder="رابط الشعار (اختياري)" type="url" value={form.logo_url} onChange={set('logo_url')} dir="ltr" />
          <input
            className={field}
            placeholder="بريد صاحب المطعم (مسجّل مسبقاً)"
            type="email"
            required
            value={form.owner_email}
            onChange={set('owner_email')}
            dir="ltr"
          />
          {success && <p className="rounded-lg bg-pine-soft p-2 text-sm text-pine">{success}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-pine py-2.5 font-bold text-white hover:bg-pine-dark disabled:opacity-60">
            {busy ? 'جاري الإضافة...' : 'إضافة المطعم'}
          </button>
        </form>

        <div>
          <h2 className="mb-3 font-display text-xl font-bold">المطاعم ({restaurants.length})</h2>
          <ul className="space-y-3">
            {restaurants.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3">
                <div className="min-w-0">
                  <p className="font-bold">
                    {r.name}
                    {r.branch_name && <span className="text-ink/60"> — {r.branch_name}</span>}
                  </p>
                  <p className="text-xs text-ink/60">
                    المالك: {r.owner?.full_name || 'غير محدد'}
                    {r.owner?.phone && ` (${r.owner.phone})`}
                  </p>
                </div>
                <button
                  onClick={() => toggleActive(r)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                    r.is_active ? 'bg-pine-soft text-pine' : 'bg-danger/10 text-danger'
                  }`}
                >
                  {r.is_active ? 'مفعّل — إيقاف' : 'موقوف — تفعيل'}
                </button>
              </li>
            ))}
            {restaurants.length === 0 && <p className="text-ink/60">لا توجد مطاعم بعد.</p>}
          </ul>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">آخر الطلبات</h2>
          <button onClick={load} className="text-sm text-pine underline">
            تحديث
          </button>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="bg-pine-soft text-start text-pine">
              <tr>
                <th className="p-3 text-start">الطلب</th>
                <th className="p-3 text-start">المطعم</th>
                <th className="p-3 text-start">الحالة</th>
                <th className="p-3 text-start">الإجمالي</th>
                <th className="p-3 text-start">الوقت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 font-bold" dir="ltr">
                    #{o.order_number}
                  </td>
                  <td className="p-3">
                    {o.restaurants?.name}
                    {o.restaurants?.branch_name && ` — ${o.restaurants.branch_name}`}
                  </td>
                  <td className="p-3">{STATUS_LABELS[o.status]}</td>
                  <td className="p-3">{formatPrice(o.total)}</td>
                  <td className="p-3 text-ink/60">{formatDateTime(o.created_at)}</td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-ink/60">
                    لا توجد طلبات بعد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function AdminPage() {
  return (
    <RoleGuard roles={['admin']}>
      <AdminPanel />
    </RoleGuard>
  );
}
