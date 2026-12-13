'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { safeNext } from '@/lib/format';

function translateError(message = '') {
  if (message.includes('Invalid login credentials')) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (message.includes('already registered')) return 'هذا البريد مسجّل مسبقاً، سجّل الدخول بدلاً من ذلك.';
  if (message.includes('Password should be')) return 'كلمة المرور قصيرة، استخدم 6 أحرف على الأقل.';
  if (message.includes('Email not confirmed')) return 'فعّل بريدك الإلكتروني من الرسالة التي وصلتك أولاً.';
  return 'حدث خطأ، حاول مرة أخرى.';
}

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ full_name: '', phone: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email: form.email,
        password: form.password,
      });
      if (error) setError(translateError(error.message));
      else router.push(next);
    } else {
      // الـ trigger في قاعدة البيانات ينشئ profile بدور customer تلقائياً
      const { data, error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: { data: { full_name: form.full_name, phone: form.phone } },
      });
      if (error) setError(translateError(error.message));
      else if (data.session) router.push(next);
      else setInfo('تم إنشاء الحساب. فعّل بريدك من الرسالة التي أرسلناها ثم سجّل الدخول.');
    }
    setBusy(false);
  }

  const field = 'w-full rounded-xl border border-line bg-white px-4 py-3 outline-none focus:border-pine';

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-3xl font-bold">{mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}</h1>

      <div className="mt-5 grid grid-cols-2 rounded-xl bg-line/60 p-1 text-sm font-medium">
        {[
          ['login', 'لدي حساب'],
          ['signup', 'حساب جديد'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setMode(key);
              setError('');
              setInfo('');
            }}
            className={`rounded-lg py-2 ${mode === key ? 'bg-white shadow-sm' : 'text-ink/60'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === 'signup' && (
          <>
            <input className={field} placeholder="الاسم الكامل" required value={form.full_name} onChange={set('full_name')} />
            <input
              className={field}
              placeholder="رقم الجوال (05xxxxxxxx)"
              type="tel"
              inputMode="numeric"
              pattern="05[0-9]{8}"
              title="أدخل رقم جوال سعودي يبدأ بـ 05"
              required
              value={form.phone}
              onChange={set('phone')}
              dir="ltr"
            />
          </>
        )}
        <input className={field} placeholder="البريد الإلكتروني" type="email" required value={form.email} onChange={set('email')} dir="ltr" />
        <input className={field} placeholder="كلمة المرور" type="password" minLength={6} required value={form.password} onChange={set('password')} dir="ltr" />

        {error && <p className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        {info && <p className="rounded-lg bg-pine-soft p-3 text-sm text-pine">{info}</p>}

        <button
          disabled={busy}
          className="w-full rounded-xl bg-pine py-3 font-bold text-white hover:bg-pine-dark disabled:opacity-60"
        >
          {busy ? 'لحظات...' : mode === 'login' ? 'دخول' : 'إنشاء الحساب'}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
