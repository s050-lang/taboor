'use client';

import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/format';

export default function PartnerPage() {
  const [form, setForm] = useState({
    restaurant_name: '',
    branch_name: '',
    city: 'الطائف',
    owner_name: '',
    phone: '',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const cleanPhone = normalizePhone(form.phone);
    if (!form.restaurant_name.trim()) {
      setError('يرجى إدخال اسم المطعم أو المقهى');
      return;
    }
    if (!form.owner_name.trim()) {
      setError('يرجى إدخال اسم المسؤول للتواصل');
      return;
    }
    if (!/^05[0-9]{8}$/.test(cleanPhone)) {
      setError('يرجى إدخال رقم جوال سعودي صحيح (مثال: 05xxxxxxxx)');
      return;
    }

    setLoading(true);
    const { error: insertError } = await supabase.from('partner_requests').insert({
      restaurant_name: form.restaurant_name.trim(),
      branch_name: form.branch_name.trim() || null,
      city: form.city.trim() || 'الطائف',
      owner_name: form.owner_name.trim(),
      phone: cleanPhone,
      notes: form.notes.trim() || null,
    });

    setLoading(false);

    if (insertError) {
      setError('تعذّر إرسال الطلب حالياً، يرجى المحاولة مرة أخرى.');
      return;
    }

    setSubmitted(true);
  }

  return (
    <div dir="rtl" className="mx-auto max-w-3xl py-6 px-4">
      <div className="mb-8 text-center">
        <span className="inline-block rounded-full bg-pine/10 px-4 py-1 text-sm font-bold text-pine mb-3">
          بوابة الشركاء والمطاعم
        </span>
        <h1 className="font-display text-3xl md:text-4xl font-extrabold text-ink">
          انضم كشريك في طابور | TABOOR
        </h1>
        <p className="mt-3 text-ink/70 text-base md:text-lg max-w-xl mx-auto">
          ضاعف مبيعات فرعك، خفف زحام الكاشير، واستقبل طلبات الاستلام المسبق بدون عمولات التوصيل المرتفعة.
        </p>
      </div>

      {/* مزايا الانضمام */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="rounded-2xl border border-line bg-white p-5 text-center shadow-sm">
          <div className="text-2xl mb-2">💸</div>
          <h3 className="font-bold text-ink">بدون عمولات مرهقة</h3>
          <p className="text-xs text-ink/65 mt-1">حافظ على كامل أرباحك مع باقات تأسيسية مرنة للمطاعم.</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5 text-center shadow-sm">
          <div className="text-2xl mb-2">📱</div>
          <h3 className="font-bold text-ink">QR خاص لفرعك</h3>
          <p className="text-xs text-ink/65 mt-1">باركود للطاولات والكاشير يتيح للعميل الطلب فوراً دون تحميل تطبيق.</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5 text-center shadow-sm">
          <div className="text-2xl mb-2">📺</div>
          <h3 className="font-bold text-ink">شاشة وتنبيهات لحظية</h3>
          <p className="text-xs text-ink/65 mt-1">شاشة عرض أرقام الطلبات + إشعار واتساب للعميل بضغطة زر.</p>
        </div>
      </div>

      {submitted ? (
        <div className="rounded-3xl border-2 border-pine bg-white p-8 text-center shadow-sm">
          <div className="text-5xl mb-3">🎉</div>
          <h2 className="font-display text-2xl font-bold text-pine">
            تم استلام طلب انضمامك بنجاح!
          </h2>
          <p className="mt-2 text-ink/75 max-w-md mx-auto">
            شكراً لتواصلك معنا. سيقوم فريق <strong>طابور</strong> بمراجعة بيانات مطعمك والتواصل معك عبر الجوال أو الواتساب لتفعيل حسابك وإضافة المنيو مجاناً.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-pine px-6 py-3 font-bold text-white hover:opacity-95"
          >
            العودة للصفحة الرئيسية
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-line bg-white p-6 md:p-8 shadow-sm space-y-5"
        >
          <h2 className="font-display text-xl font-bold text-ink border-b border-line pb-3">
            بيانات المطعم / المقهى
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-ink mb-1">
                اسم المطعم أو المقهى *
              </label>
              <input
                type="text"
                required
                placeholder="مثال: مطعم شاورما الذهبي"
                value={form.restaurant_name}
                onChange={(e) => setForm({ ...form, restaurant_name: e.target.value })}
                className="w-full rounded-xl border border-line bg-cream/40 px-4 py-2.5 text-ink focus:border-pine focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-ink mb-1">
                اسم الفرع أو الحي (اختياري)
              </label>
              <input
                type="text"
                placeholder="مثال: فرع الخالدية / النسيم"
                value={form.branch_name}
                onChange={(e) => setForm({ ...form, branch_name: e.target.value })}
                className="w-full rounded-xl border border-line bg-cream/40 px-4 py-2.5 text-ink focus:border-pine focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-ink mb-1">
                اسم المسؤول للتواصل *
              </label>
              <input
                type="text"
                required
                placeholder="الاسم الكامل"
                value={form.owner_name}
                onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                className="w-full rounded-xl border border-line bg-cream/40 px-4 py-2.5 text-ink focus:border-pine focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-ink mb-1">
                رقم الجوال (واتساب) *
              </label>
              <input
                type="tel"
                required
                dir="ltr"
                placeholder="05xxxxxxxx"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-line bg-cream/40 px-4 py-2.5 text-right text-ink focus:border-pine focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-ink mb-1">المدينة</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-xl border border-line bg-cream/40 px-4 py-2.5 text-ink focus:border-pine focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-ink mb-1">
                ملاحظات إضافية أو رابط خرائط جوجل (اختياري)
              </label>
              <input
                type="text"
                placeholder="عدد الفروع، نوع النشاط..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-xl border border-line bg-cream/40 px-4 py-2.5 text-ink focus:border-pine focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm font-bold text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-pine py-3.5 text-base font-extrabold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition"
          >
            {loading ? 'جاري إرسال الطلب...' : 'إرسال طلب الانضمام كشريك'}
          </button>
        </form>
      )}
    </div>
  );
}
