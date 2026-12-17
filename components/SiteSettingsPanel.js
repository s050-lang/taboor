'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  fetchSiteSettings,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TERMS,
  DEFAULT_PRIVACY,
} from '@/lib/siteSettings';

const TABS = [
  { key: 'contact', label: 'بيانات التواصل' },
  { key: 'terms', label: 'الشروط والأحكام' },
  { key: 'privacy', label: 'سياسة الخصوصية' },
];

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink/55">{hint}</span>}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-pine';

// يُستخدم داخل لوحة إدارة الموقع (app/admin) فقط
export default function SiteSettingsPanel() {
  const [form, setForm] = useState(DEFAULT_SITE_SETTINGS);
  const [tab, setTab] = useState('contact');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    let cancelled = false;
    fetchSiteSettings().then((s) => {
      if (cancelled) return;
      setForm(s);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setMessage({ type: '', text: '' });

    const nowIso = new Date().toISOString();
    const payload = {
      site_name: form.site_name?.trim() || 'طابور',
      contact_email: form.contact_email?.trim() || '',
      contact_phone: form.contact_phone?.trim() || '',
      contact_whatsapp: form.contact_whatsapp?.trim() || '',
      contact_address: form.contact_address?.trim() || '',
      working_hours: form.working_hours?.trim() || '',
      support_note: form.support_note?.trim() || '',
      terms_content: form.terms_content || '',
      privacy_content: form.privacy_content || '',
      updated_at: nowIso,
    };

    if (tab === 'terms') payload.terms_updated_at = nowIso;
    if (tab === 'privacy') payload.privacy_updated_at = nowIso;

    const { error } = await supabase.from('site_settings').update(payload).eq('id', 1);
    setSaving(false);

    if (error) {
      setMessage({ type: 'error', text: 'تعذّر الحفظ. تأكد من أن حسابك يملك صلاحية إدارة الموقع.' });
      return;
    }
    setForm((prev) => ({ ...prev, ...payload }));
    setMessage({ type: 'ok', text: 'تم حفظ التعديلات.' });
  }

  function restoreDefault(key, value) {
    if (typeof window !== 'undefined' && !window.confirm('سيتم استبدال النص الحالي بالنص الافتراضي. هل تريد المتابعة؟')) {
      return;
    }
    setField(key, value);
  }

  if (loading) {
    return (
      <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink/60">
        جاري تحميل إعدادات الموقع...
      </p>
    );
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setMessage({ type: '', text: '' });
            }}
            className={`rounded-full px-4 py-2 transition ${
              tab === t.key ? 'bg-pine text-white' : 'bg-cream text-ink/75 hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        {tab === 'contact' && (
          <>
            <Field label="اسم الموقع">
              <input className={inputClass} value={form.site_name || ''} onChange={(e) => setField('site_name', e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="البريد الإلكتروني">
                <input type="email" dir="ltr" className={inputClass} value={form.contact_email || ''} onChange={(e) => setField('contact_email', e.target.value)} />
              </Field>
              <Field label="رقم الهاتف">
                <input type="tel" dir="ltr" className={inputClass} value={form.contact_phone || ''} onChange={(e) => setField('contact_phone', e.target.value)} />
              </Field>
              <Field label="رقم الواتساب" hint="بصيغة دولية بدون علامة +، مثال: 9665XXXXXXXX">
                <input type="tel" dir="ltr" className={inputClass} value={form.contact_whatsapp || ''} onChange={(e) => setField('contact_whatsapp', e.target.value)} />
              </Field>
              <Field label="ساعات الرد">
                <input className={inputClass} value={form.working_hours || ''} onChange={(e) => setField('working_hours', e.target.value)} />
              </Field>
            </div>
            <Field label="العنوان">
              <input className={inputClass} value={form.contact_address || ''} onChange={(e) => setField('contact_address', e.target.value)} />
            </Field>
            <Field label="ملاحظة تظهر أسفل صفحة التواصل">
              <textarea rows={3} className={inputClass} value={form.support_note || ''} onChange={(e) => setField('support_note', e.target.value)} />
            </Field>
          </>
        )}

        {tab === 'terms' && (
          <>
            <Field
              label="نص الشروط والأحكام"
              hint="ابدأ العنوان بعلامة ## واترك سطراً فارغاً بين الفقرات. إذا تُرك الحقل فارغاً يظهر النص الافتراضي."
            >
              <textarea rows={18} className={`${inputClass} leading-7`} value={form.terms_content || ''} onChange={(e) => setField('terms_content', e.target.value)} />
            </Field>
            <button
              type="button"
              onClick={() => restoreDefault('terms_content', DEFAULT_TERMS)}
              className="rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink/75 transition hover:text-ink"
            >
              تحميل النص الافتراضي للتعديل عليه
            </button>
          </>
        )}

        {tab === 'privacy' && (
          <>
            <Field
              label="نص سياسة الخصوصية"
              hint="ابدأ العنوان بعلامة ## واترك سطراً فارغاً بين الفقرات. إذا تُرك الحقل فارغاً يظهر النص الافتراضي."
            >
              <textarea rows={18} className={`${inputClass} leading-7`} value={form.privacy_content || ''} onChange={(e) => setField('privacy_content', e.target.value)} />
            </Field>
            <button
              type="button"
              onClick={() => restoreDefault('privacy_content', DEFAULT_PRIVACY)}
              className="rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink/75 transition hover:text-ink"
            >
              تحميل النص الافتراضي للتعديل عليه
            </button>
          </>
        )}
      </div>

      {message.text && (
        <p
          className={`rounded-xl p-3 text-xs font-bold ${
            message.type === 'error' ? 'bg-danger/10 text-danger' : 'bg-emerald-50 text-emerald-800'
          }`}
        >
          {message.text}
        </p>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={handleSave}
        className="rounded-xl bg-pine px-6 py-2.5 text-sm font-bold text-white transition hover:bg-pine-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}
      </button>
    </div>
  );
}
