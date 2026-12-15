'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/lib/format';

export default function PromoManager({ restaurantId }) {
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState('');
  const [minOrder, setMinOrder] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('promo_codes')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false });
    setPromos(data || []);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return;

    setBusy(true);
    const { error: rpcErr } = await supabase.rpc('create_promo_code', {
      p_restaurant_id: restaurantId,
      p_code: cleanCode,
      p_discount_type: discountType,
      p_discount_value: Number(discountValue),
      p_min_order: Number(minOrder) || 0,
    });
    setBusy(false);

    if (rpcErr) {
      setError(
        rpcErr.message?.includes('unique') || rpcErr.message?.includes('duplicate')
          ? 'هذا الكود موجود مسبقاً، اختر رمزاً آخر.'
          : rpcErr.message || 'تعذّر إنشاء الكوبون.'
      );
    } else {
      setCode('');
      setDiscountValue('');
      setMinOrder('0');
      load();
    }
  }

  async function toggleActive(p) {
    const { error: updErr } = await supabase
      .from('promo_codes')
      .update({ is_active: !p.is_active })
      .eq('id', p.id);
    if (!updErr) {
      setPromos((list) => list.map((x) => (x.id === p.id ? { ...x, is_active: !p.is_active } : x)));
    }
  }

  async function deletePromo(id) {
    if (!window.confirm('حذف كود الخصم هذا؟')) return;
    const { error: delErr } = await supabase.from('promo_codes').delete().eq('id', id);
    if (!delErr) setPromos((list) => list.filter((x) => x.id !== id));
  }

  const field = 'w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-pine';

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <form onSubmit={handleAdd} className="h-fit space-y-3 rounded-2xl border border-line bg-white p-4">
        <h2 className="font-display text-lg font-bold">🎟️ إنشاء كود خصم جديد</h2>
        <input
          className={`${field} uppercase font-bold tracking-wider`}
          placeholder="كود الخصم (مثال: TABOOR20)"
          required
          maxLength={20}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          dir="ltr"
        />
        <div className="grid grid-cols-2 gap-2">
          <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className={field}>
            <option value="percent">نسبة مئوية (%)</option>
            <option value="fixed">مبلغ ثابت (ر.س)</option>
          </select>
          <input
            className={field}
            type="number"
            min="1"
            step="0.5"
            required
            placeholder={discountType === 'percent' ? 'مثال: 15' : 'مثال: 10'}
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            dir="ltr"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-ink/60">الحد الأدنى للطلب (ر.س)</label>
          <input
            className={field}
            type="number"
            min="0"
            step="1"
            value={minOrder}
            onChange={(e) => setMinOrder(e.target.value)}
            dir="ltr"
          />
        </div>
        {error && <p className="rounded-lg bg-danger/10 p-2 text-xs text-danger">{error}</p>}
        <button
          disabled={busy}
          className="w-full rounded-xl bg-pine py-2.5 text-sm font-bold text-white hover:bg-pine-dark disabled:opacity-50"
        >
          {busy ? 'جاري الإنشاء...' : 'إضافة الكوبون'}
        </button>
      </form>

      <div>
        <h2 className="mb-3 font-display text-lg font-bold">أكواد الخصم الحالية ({promos.length})</h2>
        {loading ? (
          <p className="text-sm text-ink/60">جاري التحميل...</p>
        ) : promos.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink/60">
            لا توجد أكواد خصم بعد. أنشئ أول كوبون لجذب عملائك!
          </p>
        ) : (
          <ul className="space-y-2.5">
            {promos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3.5">
                <div>
                  <span className="rounded-lg bg-pine/10 px-2.5 py-1 font-mono text-sm font-bold text-pine" dir="ltr">
                    {p.code}
                  </span>
                  <p className="mt-1 text-xs text-ink/70">
                    الخصم:{' '}
                    <strong>
                      {p.discount_type === 'percent' ? `${p.discount_value}%` : formatPrice(p.discount_value)}
                    </strong>
                    {Number(p.min_order) > 0 && ` • الحد الأدنى: ${formatPrice(p.min_order)}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(p)}
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      p.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-line text-ink/60'
                    }`}
                  >
                    {p.is_active ? 'مفعّل' : 'موقوف'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePromo(p.id)}
                    className="text-xs text-danger underline"
                  >
                    حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
