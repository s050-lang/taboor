'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { formatPrice, normalizePhone } from '@/lib/format';
import { getGuestInfo, saveGuestInfo, saveOrder } from '@/lib/guest';

// أثناء التطوير نُظهر تفاصيل الخطأ التقنية تحت الرسالة. اجعلها false عند الإطلاق.
const SHOW_ERROR_DETAILS = true;

const inputClass = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-pine';

// يمنع بقاء الزر معلّقاً إذا لم يردّ الخادم
const withTimeout = (promise, ms = 20000) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

// يحوّل أي خطأ إلى رسالة عربية واضحة + تفصيل تقني
function friendlyError(err) {
  const msg = err?.message || String(err || '');
  const detail = [err?.code, msg].filter(Boolean).join(' — ');

  // رسائل دالة create_order نفسها عربية (مطعم مغلق، وجبة غير متوفرة...) نعرضها كما هي
  if (/[\u0600-\u06FF]/.test(msg)) return { text: msg };
  if (msg === 'timeout') return { text: 'استغرق الاتصال وقتاً طويلاً. تحقق من الإنترنت وحاول مرة أخرى.', detail };
  if (/anonymous/i.test(msg)) return { text: 'تعذّر بدء الطلب السريع. حاول لاحقاً أو سجّل الدخول.', detail };
  if (/captcha/i.test(msg)) return { text: 'فشل التحقق الأمني، أعد المحاولة.', detail };
  if (err?.code === 'PGRST202' || /could not find the function/i.test(msg))
    return { text: 'الخدمة قيد التحديث حالياً، حاول بعد قليل.', detail };
  if (/row-level security|permission denied|jwt/i.test(msg)) return { text: 'لا تملك صلاحية إتمام هذا الطلب.', detail };
  if (/failed to fetch|network|load failed/i.test(msg)) return { text: 'تعذّر الاتصال بالخادم. تحقق من الإنترنت.', detail };
  return { text: 'تعذّر إرسال الطلب، حاول مرة أخرى.', detail };
}

function CartPanel({ lines, total, notes, setNotes, customer, setCustomer, change, onCheckout, busy, error, closed }) {
  const errorRef = useRef(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [error]);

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
                  <p className="text-sm text-ink/60">{formatPrice(l.price * l.qty)}</p>
                </div>
                <Stepper qty={l.qty} onChange={(d) => change(l.id, d)} />
              </li>
            ))}
          </ul>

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
            <p className="text-xs text-ink/60">لا حاجة لإنشاء حساب. اسمك وجوالك فقط ليعرف المطعم طلبك.</p>
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات للمطعم (اختياري)"
            rows={2}
            className="mt-2 w-full resize-none rounded-xl border border-line bg-white p-3 text-sm outline-none focus:border-pine"
          />

          <div className="mt-4 flex items-center justify-between text-lg font-bold">
            <span>الإجمالي</span>
            <span>{formatPrice(total)}</span>
          </div>
          <p className="mt-1 text-xs text-ink/60">الدفع نقداً عند الاستلام من الفرع.</p>

          {error && (
            <div ref={errorRef} role="alert" className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">
              <p className="font-medium">{error.text}</p>
              {SHOW_ERROR_DETAILS && error.detail && (
                <p className="mt-1 break-all text-xs opacity-70" dir="ltr">
                  {error.detail}
                </p>
              )}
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

function Stepper({ qty, onChange }) {
  return (
    <div className="flex items-center gap-1 rounded-full border border-line bg-white">
      <button type="button" onClick={() => onChange(1)} aria-label="زيادة" className="h-8 w-8 rounded-full text-lg hover:bg-pine-soft">
        +
      </button>
      <span className="min-w-[1.5rem] text-center text-sm font-bold">{qty}</span>
      <button type="button" onClick={() => onChange(-1)} aria-label="إنقاص" className="h-8 w-8 rounded-full text-lg hover:bg-pine-soft">
        −
      </button>
    </div>
  );
}

export default function RestaurantPage() {
  const { id } = useParams();
  const router = useRouter();
  const { profile } = useAuth();

  const [restaurant, setRestaurant] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState({}); // { menuItemId: quantity }
  const [notes, setNotes] = useState('');
  const [customer, setCustomer] = useState({ name: '', phone: '' });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { text, detail }

  useEffect(() => {
    async function load() {
      const [r, m] = await Promise.all([
        supabase.from('restaurants').select('*').eq('id', id).maybeSingle(),
        supabase.from('menu_items').select('*').eq('restaurant_id', id).eq('is_available', true).order('sort_order').order('name'),
      ]);
      setRestaurant(r.data);
      setItems(m.data || []);
      setLoading(false);
    }
    load();
  }, [id]);

  // تعبئة الاسم والجوال من المتصفح (آخر طلب) أو من الحساب إن وُجد
  useEffect(() => {
    const saved = getGuestInfo();
    setCustomer((c) => ({ name: c.name || saved.name, phone: c.phone || saved.phone }));
  }, []);
  useEffect(() => {
    if (!profile) return;
    setCustomer((c) => ({ name: c.name || profile.full_name || '', phone: c.phone || profile.phone || '' }));
  }, [profile]);

  // حفظ السلة مؤقتاً حتى لا تضيع عند تحديث الصفحة
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(`cart:${id}`);
      if (saved) setCart(JSON.parse(saved));
    } catch {}
  }, [id]);
  useEffect(() => {
    try {
      sessionStorage.setItem(`cart:${id}`, JSON.stringify(cart));
    } catch {}
  }, [cart, id]);

  const change = (itemId, delta) =>
    setCart((c) => {
      const qty = Math.min(99, (c[itemId] || 0) + delta);
      const next = { ...c };
      if (qty <= 0) delete next[itemId];
      else next[itemId] = qty;
      return next;
    });

  const lines = useMemo(
    () => items.filter((i) => cart[i.id]).map((i) => ({ ...i, qty: cart[i.id] })),
    [items, cart]
  );
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const grouped = useMemo(() => {
    const map = new Map();
    items.forEach((i) => {
      const key = i.category || 'الوجبات';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(i);
    });
    return [...map.entries()];
  }, [items]);

  async function checkout() {
    if (busy) return;
    setError(null);

    const name = customer.name.trim();
    const phone = normalizePhone(customer.phone);
    if (lines.length === 0) return setError({ text: 'السلة فارغة. أضف وجبة أولاً.' });
    if (name.length < 2) return setError({ text: 'اكتب اسمك من فضلك.' });
    if (!/^05[0-9]{8}$/.test(phone)) return setError({ text: 'رقم الجوال غير صحيح. مثال: 0512345678' });

    setBusy(true);
    try {
      // طلب سريع: إن لم توجد جلسة ننشئ جلسة ضيف تلقائياً (بدون حساب)
      const { data: sess } = await withTimeout(supabase.auth.getSession());
      if (!sess.session) {
        const { error: anonError } = await withTimeout(supabase.auth.signInAnonymously());
        if (anonError) throw anonError;
      }

      const { data, error: rpcError } = await withTimeout(
        supabase.rpc('create_order', {
          p_restaurant_id: id,
          p_items: lines.map((l) => ({ menu_item_id: l.id, quantity: l.qty })),
          p_notes: notes.trim() || null,
          p_customer_name: name,
          p_customer_phone: phone,
        })
      );
      if (rpcError) throw rpcError;
      if (!data) throw new Error('لم يصل رقم الطلب من الخادم، حاول مرة أخرى.');

      // نحفظ بيانات الزبون وطلبه في متصفحه لمتابعته لاحقاً
      saveGuestInfo({ name, phone });
      saveOrder({ id: data, restaurantId: id, restaurantName: restaurant.name, createdAt: new Date().toISOString() });
      try {
        sessionStorage.removeItem(`cart:${id}`);
      } catch {}
      router.push(`/order/${data}`);
    } catch (err) {
      console.error('checkout failed:', err);
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  if (loading) return <p className="py-12 text-center text-ink/60">جاري التحميل...</p>;
  if (!restaurant) return <p className="py-12 text-center text-ink/60">المطعم غير موجود.</p>;

  const closed = !restaurant.is_open;
  const panelProps = { lines, total, notes, setNotes, customer, setCustomer, change, onCheckout: checkout, busy, error, closed };

  return (
    <div>
      <header className="mb-6 flex items-center gap-4">
        {restaurant.logo_url ? (
          <img src={restaurant.logo_url} alt="" className="h-16 w-16 rounded-xl object-cover" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-pine-soft font-display text-2xl text-pine">
            {restaurant.name.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold">
            {restaurant.name}
            {restaurant.branch_name && <span className="text-ink/60"> — {restaurant.branch_name}</span>}
          </h1>
          <p className="text-sm text-ink/60">
            الاستلام من: {[restaurant.address, restaurant.city].filter(Boolean).join('، ') || 'غير محدد'}
          </p>
        </div>
      </header>

      {closed && (
        <p className="mb-6 rounded-xl bg-saffron-soft p-4 text-sm">
          المطعم مغلق حالياً. يمكنك تصفح القائمة، وسيتاح الطلب عند الفتح.
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-8">
          {grouped.length === 0 && <p className="text-ink/60">لا توجد وجبات متاحة حالياً.</p>}
          {grouped.map(([category, list]) => (
            <section key={category}>
              <h2 className="mb-3 font-display text-xl font-bold">{category}</h2>
              <ul className="space-y-3">
                {list.map((item) => (
                  <li key={item.id} className="flex gap-3 rounded-2xl border border-line bg-white p-3">
                    {item.image_url && (
                      <img src={item.image_url} alt="" className="h-24 w-24 shrink-0 rounded-xl object-cover" />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h3 className="font-bold">{item.name}</h3>
                      {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-ink/60">{item.description}</p>}
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <span className="font-bold text-pine">{formatPrice(item.price)}</span>
                        {cart[item.id] ? (
                          <Stepper qty={cart[item.id]} onChange={(d) => change(item.id, d)} />
                        ) : (
                          <button
                            type="button"
                            onClick={() => change(item.id, 1)}
                            disabled={closed}
                            className="rounded-full bg-pine px-4 py-1.5 text-sm font-medium text-white hover:bg-pine-dark disabled:opacity-40"
                          >
                            إضافة
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* السلة على الشاشات الكبيرة */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-line bg-white p-4">
            <CartPanel {...panelProps} />
          </div>
        </aside>
      </div>

      {/* شريط السلة السفلي على الجوال */}
      {count > 0 && !sheetOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper p-3 lg:hidden">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex w-full items-center justify-between rounded-xl bg-pine px-4 py-3 font-bold text-white"
          >
            <span>عرض السلة ({count})</span>
            <span>{formatPrice(total)}</span>
          </button>
        </div>
      )}

      {sheetOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-ink/40 lg:hidden" onClick={() => setSheetOpen(false)}>
          <div
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={() => setSheetOpen(false)} className="mb-2 text-sm text-ink/60">
              إغلاق
            </button>
            <CartPanel {...panelProps} />
          </div>
        </div>
      )}
    </div>
  );
}
