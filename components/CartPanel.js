'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatPrice } from '@/lib/format';

const inputClass = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-pine';

export default function CartPanel({
  restaurantId,
  lines,
  subtotal,
  promo,
  setPromo,
  notes,
  setNotes,
  customer,
  setCustomer,
  changeQty,
  onCheckout,
  busy,
  error,
  closed,
}) {
  const errorRef = useRef(null);
  const [promoInput, setPromoInput] = useState(promo?.code || '');
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoErr, setPromoErr] = useState('');

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [error]);

  async function applyPromo() {
    const clean = promoInput.trim().toUpperCase();
    if (!clean) return;
    setPromoBusy(true);
    setPromoErr('');

    const { data, error: rpcErr } = await supabase.rpc('validate_promo_code', {
      p_restaurant_id: restaurantId,
      p_code: clean,
      p_subtotal: subtotal,
    });

    setPromoBusy(false);
    if (rpcErr) {
      setPromoErr(rpcErr.message || 'كود الخصم غير صالح.');
      setPromo(null);
    } else {
      setPromo(data);
    }
  }

  const discount = promo ? Math.min(subtotal, Number(promo.discount_amount) || 0) : 0;
  const finalTotal = Math.max(0, subtotal - discount);

  return (
    <div className="flex h-full flex-col">
      <h2 className="font-display text-xl font-bold">سلتك</h2>

      {lines.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink/60">السلة فارغة. أضف وجبة من القائمة.</p>
      ) : (
        <>
          <ul className="mt-3 flex-1 divide-y divide-line overflow-y-auto">
            {lines.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{l.name}</p>
                  {l.optionsText && <p className="text-xs text-pine">+ {l.optionsText}</p>}
                  <p className="text-sm text-ink/60">{formatPrice(l.unitPrice * l.qty)}</p>
                </div>
                <div className="flex items-center gap-1 rounded-full border border-line bg-white">
                  <button type="button" onClick={() => changeQty(l.id, 1)} className="h-8 w-8 rounded-full text-lg hover:bg-pine-soft">+</button>
                  <span className="min-w-[1.5rem] text-center text-sm font-bold">{l.qty}</span>
                  <button type="button" onClick={() => changeQty(l.id, -1)} className="h-8 w-8 rounded-full text-lg hover:bg-pine-soft">−</button>
                </div>
              </li>
            ))}
          </ul>

          {/* حقل كود الخصم */}
          <div className="mt-3 rounded-xl border border-dashed border-pine/40 bg-pine/5 p-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="لديك كود خصم؟"
                className="flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-bold uppercase outline-none focus:border-pine"
                dir="ltr"
              />
              {promo ? (
                <button
                  type="button"
                  onClick={() => { setPromo(null); setPromoInput(''); setPromoErr(''); }}
                  className="rounded-lg bg-danger/10 px-3 py-1.5 text-xs font-bold text-danger"
                >
                  إزالة
                </button>
              ) : (
                <button
                  type="button"
                  disabled={promoBusy || !promoInput.trim()}
                  onClick={applyPromo}
                  className="rounded-lg bg-pine px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {promoBusy ? '...' : 'تطبيق'}
                </button>
              )}
            </div>
            {promoErr && <p className="mt-1 text-[11px] text-danger">{promoErr}</p>}
            {promo && <p className="mt-1 text-[11px] font-bold text-emerald-700">✓ تم تطبيق الخصم ({promo.code})</p>}
          </div>

          <div className="mt-3 space-y-2">
            <input
              className={inputClass}
              placeholder="الاسم"
              autoComplete="name"
              maxLength={60}
              value={customer.name}
              onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
            />
            <input
              className={inputClass}
              placeholder="رقم الجوال (05xxxxxxxx)"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={14}
              dir="ltr"
              value={customer.phone}
              onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
            />
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات للمطعم (اختياري)"
            rows={2}
            className="mt-2 w-full resize-none rounded-xl border border-line bg-white p-3 text-sm outline-none focus:border-pine"
          />

          <div className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
            {discount > 0 && (
              <>
                <div className="flex justify-between text-ink/60">
                  <span>المجموع الفرعي</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>الخصم</span>
                  <span>- {formatPrice(discount)}</span>
                </div>
              </>
            )}
            <div className="flex items-center justify-between text-lg font-bold">
              <span>الإجمالي</span>
              <span>{formatPrice(finalTotal)}</span>
            </div>
          </div>
          <p className="mt-1 text-xs text-ink/60">الدفع نقداً عند الاستلام من الفرع.</p>

          {error && (
            <div ref={errorRef} role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
              <p className="font-medium">{error.text}</p>
            </div>
          )}

          <button
            type="button"
            onClick={onCheckout}
            disabled={busy || closed}
            className="mt-4 w-full rounded-xl bg-saffron py-3 font-bold text-ink hover:brightness-95 disabled:opacity-50"
          >
            {closed ? 'المطعم مغلق حالياً' : busy ? 'جاري إرسال الطلب...' : 'إتمام الطلب (الدفع عند الاستلام)'}
          </button>
        </>
      )}
    </div>
  );
}
