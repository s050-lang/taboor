'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { normalizePhone, safeNext } from '@/lib/format';

function toE164Saudi(raw) {
  const clean = normalizePhone(raw);
  if (/^05\d{8}$/.test(clean)) return `+966${clean.slice(1)}`;
  return null;
}

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [step, setStep] = useState('phone'); // 'phone' | 'otp' | 'admin_email'
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function sendWhatsAppOtp(e) {
    e.preventDefault();
    setError('');
    setInfo('');

    const e164 = toE164Saudi(phone);
    if (!e164) {
      setError('يرجى إدخال رقم جوال سعودي صحيح يبدأ بـ 05 (مثال: 05xxxxxxxx).');
      return;
    }

    setBusy(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({
      phone: e164,
      options: { channel: 'whatsapp' },
    });
    setBusy(false);

    if (otpError) {
      setError(
        otpError.message.includes('Unsupported phone provider')
          ? 'خدمة إرسال كود واتساب قيد التفعيل في لوحة Supabase. تواصل مع الإدارة.'
          : 'تعذّر إرسال رمز التحقق عبر واتساب، تأكد من الرقم وحاول مرة أخرى.'
      );
      return;
    }

    setStep('otp');
    setInfo(`تم إرسال رمز التحقق المكون من 6 أرقام إلى واتساب ${normalizePhone(phone)}`);
  }

  async function verifyOtp(e) {
    e.preventDefault();
    setError('');
    const e164 = toE164Saudi(phone);
    if (!e164 || otp.trim().length < 6) {
      setError('أدخل رمز التحقق المكون من 6 أرقام.');
      return;
    }

    setBusy(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone: e164,
      token: otp.trim(),
      type: 'sms',
    });
    setBusy(false);

    if (verifyError) {
      setError('رمز التحقق غير صحيح أو منتهي الصلاحية، حاول مرة أخرى.');
      return;
    }

    router.push(next === '/' ? '/restaurant-dashboard' : next);
  }

  async function submitAdminEmail(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setBusy(false);
    if (loginError) setError('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    else router.push(next === '/' ? '/admin' : next);
  }

  const field = 'w-full rounded-xl border border-line bg-white px-4 py-3 outline-none focus:border-pine';

  return (
    <div className="mx-auto max-w-md py-6">
      <h1 className="font-display text-3xl font-bold text-ink">
        {step === 'admin_email' ? 'دخول الإدارة' : 'دخول المطاعم والشركاء'}
      </h1>
      <p className="mt-2 text-sm text-ink/65">
        {step === 'admin_email'
          ? 'خاص بمدير المنصة فقط.'
          : 'سجّل دخولك برقم الجوال وسيصلك رمز تأكيد فوري عبر واتساب.'}
      </p>

      {step === 'phone' && (
        <form onSubmit={sendWhatsAppOtp} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-bold text-ink">رقم الجوال (واتساب)</label>
            <input
              className={field}
              placeholder="05xxxxxxxx"
              type="tel"
              inputMode="numeric"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              dir="ltr"
            />
          </div>

          {error && <p className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}

          <button
            disabled={busy}
            className="w-full rounded-xl bg-pine py-3 font-bold text-white hover:bg-pine-dark disabled:opacity-60"
          >
            {busy ? 'جاري إرسال الرمز...' : 'إرسال رمز التأكيد عبر واتساب'}
          </button>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={verifyOtp} className="mt-6 space-y-4">
          {info && <p className="rounded-lg bg-pine-soft p-3 text-sm text-pine">{info}</p>}

          <div>
            <label className="mb-1 block text-sm font-bold text-ink">رمز التحقق (6 أرقام)</label>
            <input
              className={`${field} text-center text-2xl font-bold tracking-[0.4em]`}
              placeholder="000000"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              dir="ltr"
            />
          </div>

          {error && <p className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}

          <button
            disabled={busy}
            className="w-full rounded-xl bg-pine py-3 font-bold text-white hover:bg-pine-dark disabled:opacity-60"
          >
            {busy ? 'جاري التحقق...' : 'تأكيد ودخول لوحة المطعم'}
          </button>

          <button
            type="button"
            onClick={() => {
              setStep('phone');
              setOtp('');
              setError('');
            }}
            className="w-full text-center text-sm text-ink/60 underline hover:text-ink"
          >
            تغيير رقم الجوال
          </button>
        </form>
      )}

      {step === 'admin_email' && (
        <form onSubmit={submitAdminEmail} className="mt-6 space-y-4">
          <input
            className={field}
            placeholder="البريد الإلكتروني للإدارة"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
          />
          <input
            className={field}
            placeholder="كلمة المرور"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            dir="ltr"
          />
          {error && <p className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
          <button
            disabled={busy}
            className="w-full rounded-xl bg-pine py-3 font-bold text-white hover:bg-pine-dark disabled:opacity-60"
          >
            {busy ? 'لحظات...' : 'دخول الإدارة'}
          </button>
        </form>
      )}

      <div className="mt-8 border-t border-line pt-4 text-center">
        <button
          type="button"
          onClick={() => {
            setStep(step === 'admin_email' ? 'phone' : 'admin_email');
            setError('');
            setInfo('');
          }}
          className="text-xs text-ink/50 hover:text-ink underline"
        >
          {step === 'admin_email' ? 'العودة لدخول المطاعم برقم الجوال' : 'دخول الإدارة بالبريد الإلكتروني'}
        </button>
      </div>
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
