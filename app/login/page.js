'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { normalizePhone, safeNext } from '@/lib/format';

function phoneToInternalEmail(rawPhone) {
  const clean = normalizePhone(rawPhone);
  if (!/^05\d{8}$/.test(clean)) return null;
  return `taboor.${clean}@gmail.com`;
}

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [mode, setMode] = useState('partner_login');
  const [phone, setPhone] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function finalizePartnerSession(cleanPhone) {
    await supabase.rpc('complete_partner_onboarding', { p_phone: cleanPhone });
    await supabase.auth.refreshSession();
    window.location.href = next === '/' ? '/restaurant-dashboard' : next;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setBusy(true);

    if (mode === 'admin') {
      const { error: adminErr } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (adminErr) setError('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      else router.push(next === '/' ? '/admin' : next);
      return;
    }

    const internalEmail = phoneToInternalEmail(phone);
    if (!internalEmail) {
      setBusy(false);
      setError('يرجى إدخال رقم جوال سعودي صحيح يبدأ بـ 05 (مثال: 05xxxxxxxx).');
      return;
    }

    const cleanPhone = normalizePhone(phone);

    if (mode === 'partner_login') {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: internalEmail,
        password,
      });
      if (signInErr) {
        setBusy(false);
        setError('رقم الجوال أو كلمة المرور غير صحيحة.');
        return;
      }
      await finalizePartnerSession(cleanPhone);
    } else if (mode === 'partner_reset') {
      const { error: resetErr } = await supabase.rpc('reset_partner_password', {
        p_phone: cleanPhone,
        p_code: activationCode,
        p_new_password: password,
      });

      if (resetErr) {
        setBusy(false);
        setError(resetErr.message);
        return;
      }

      const { error: autoLoginErr } = await supabase.auth.signInWithPassword({
        email: internalEmail,
        password,
      });

      if (autoLoginErr) {
        setBusy(false);
        setSuccessMsg('تم تحديث كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن.');
        setMode('partner_login');
      } else {
        await finalizePartnerSession(cleanPhone);
      }
    } else {
      const { data: restaurantName, error: verifyErr } = await supabase.rpc('verify_partner_activation', {
        p_phone: cleanPhone,
        p_code: activationCode,
      });

      if (verifyErr) {
        setBusy(false);
        setError(verifyErr.message);
        return;
      }

      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: internalEmail,
        password,
        options: {
          data: { full_name: restaurantName || 'شريك طابور', phone: cleanPhone, role: 'restaurant' },
        },
      });

      if (signUpErr) {
        setBusy(false);
        setError(
          signUpErr.message.includes('already registered')
            ? 'هذا الرقم مفعّل مسبقاً، اختر "تسجيل الدخول".'
            : `تعذّر إنشاء الحساب: ${signUpErr.message}`
        );
        return;
      }

      if (data.session) {
        await finalizePartnerSession(cleanPhone);
      } else {
        setBusy(false);
        setError('تأكد من إيقاف خيار Confirm Email في إعدادات Supabase ثم جرب تسجيل الدخول.');
      }
    }
  }

  const field = 'w-full rounded-xl border border-line bg-white px-4 py-3 outline-none focus:border-pine';

  return (
    <div className="mx-auto max-w-md py-6">
      <h1 className="font-display text-3xl font-bold text-ink">
        {mode === 'admin'
          ? 'دخول الإدارة'
          : mode === 'partner_reset'
          ? 'استعادة كلمة المرور'
          : 'بوابة المطاعم والشركاء'}
      </h1>
      <p className="mt-2 text-sm text-ink/65">
        {mode === 'admin'
          ? 'خاص بمدير المنصة فقط.'
          : mode === 'partner_reset'
          ? 'أدخل رقم الجوال وكود التفعيل الخاص بالمطعم لتعيين كلمة مرور جديدة.'
          : 'سجّل دخولك برقم الجوال وكلمة المرور لإدارة الطلبات والمنيو.'}
      </p>

      {mode !== 'admin' && mode !== 'partner_reset' && (
        <div className="mt-5 grid grid-cols-2 rounded-xl bg-line/60 p-1 text-sm font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('partner_login');
              setError('');
              setSuccessMsg('');
            }}
            className={`rounded-lg py-2 transition ${mode === 'partner_login' ? 'bg-white shadow-sm text-pine' : 'text-ink/60'}`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('partner_signup');
              setError('');
              setSuccessMsg('');
            }}
            className={`rounded-lg py-2 transition ${mode === 'partner_signup' ? 'bg-white shadow-sm text-pine' : 'text-ink/60'}`}
          >
            تفعيل حساب جديد
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {mode === 'admin' ? (
          <input
            className={field}
            placeholder="البريد الإلكتروني للإدارة"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
          />
        ) : (
          <>
            <input
              className={field}
              placeholder="رقم الجوال (05xxxxxxxx)"
              type="tel"
              inputMode="numeric"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              dir="ltr"
            />
            {(mode === 'partner_signup' || mode === 'partner_reset') && (
              <input
                className={`${field} uppercase tracking-widest font-bold`}
                placeholder="كود التفعيل الخاص بالمطعم (مثال: A4B92C)"
                type="text"
                maxLength={10}
                required
                value={activationCode}
                onChange={(e) => setActivationCode(e.target.value.toUpperCase())}
                dir="ltr"
              />
            )}
          </>
        )}

        <div>
          <input
            className={field}
            placeholder={
              mode === 'partner_reset'
                ? 'كلمة المرور الجديدة (6 أحرف أو أرقام على الأقل)'
                : 'كلمة المرور (6 أحرف أو أرقام على الأقل)'
            }
            type="password"
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            dir="ltr"
          />

          {mode === 'partner_login' && (
            <div className="mt-2 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('partner_reset');
                  setError('');
                  setSuccessMsg('');
                  setPassword('');
                }}
                className="font-bold text-pine hover:underline"
              >
                نسيت كلمة المرور؟
              </button>
              <a
                href="https://wa.me"
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink/55 hover:text-ink underline"
              >
                فقدت كود التفعيل؟ تواصل مع الدعم
              </a>
            </div>
          )}
        </div>

        {error && <p className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        {successMsg && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{successMsg}</p>}

        <button
          disabled={busy}
          className="w-full rounded-xl bg-pine py-3 font-bold text-white hover:bg-pine-dark disabled:opacity-60"
        >
          {busy
            ? 'لحظات...'
            : mode === 'partner_signup'
            ? 'تفعيل الحساب والدخول'
            : mode === 'partner_reset'
            ? 'حفظ كلمة المرور الجديدة والدخول'
            : 'دخول'}
        </button>

        {mode === 'partner_reset' && (
          <button
            type="button"
            onClick={() => {
              setMode('partner_login');
              setError('');
              setSuccessMsg('');
            }}
            className="w-full text-center text-xs font-bold text-ink/60 hover:text-ink underline"
          >
            العودة لتسجيل الدخول
          </button>
        )}
      </form>

      <div className="mt-8 border-t border-line pt-4 text-center">
        <button
          type="button"
          onClick={() => {
            setMode(mode === 'admin' ? 'partner_login' : 'admin');
            setError('');
            setSuccessMsg('');
          }}
          className="text-xs text-ink/50 hover:text-ink underline"
        >
          {mode === 'admin' ? 'العودة لدخول المطاعم برقم الجوال' : 'دخول الإدارة بالبريد الإلكتروني'}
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
