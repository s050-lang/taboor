'use client';

import { useState } from 'react';
import Link from 'next/link';

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-bold text-ink/75 transition hover:text-ink"
    >
      {copied ? 'تم النسخ' : 'نسخ الرابط'}
    </button>
  );
}

function LinkRow({ title, desc, href, external, copyValue }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-bold text-ink">{title}</p>
        <p className="text-[11px] text-ink/55">{desc}</p>
      </div>
      <div className="flex items-center gap-2">
        {copyValue && <CopyButton value={copyValue} />}
        {external ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-pine px-3 py-1 text-[11px] font-bold text-white transition hover:bg-pine-dark"
          >
            فتح
          </a>
        ) : (
          <Link
            href={href}
            className="rounded-lg bg-pine px-3 py-1 text-[11px] font-bold text-white transition hover:bg-pine-dark"
          >
            فتح
          </Link>
        )}
      </div>
    </li>
  );
}

function Axis({ title, subtitle, children }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <h3 className="text-sm font-black text-pine">{title}</h3>
      <p className="mt-0.5 text-[11px] text-ink/55">{subtitle}</p>
      <ul className="mt-2 divide-y divide-line/70">{children}</ul>
    </section>
  );
}

// بديل أيقونتي "شاشة الطلبات" و"نسخ رابط الشاشة": ثلاثة محاور (العميل، الفرع، الإدارة)
// restaurant: بيانات المنشأة | isAdmin: إظهار محور الإدارة لمدير الموقع فقط
export default function AccessHub({ restaurant, isAdmin = false }) {
  const id = restaurant?.id;
  if (!id) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const customerUrl = `${origin}/restaurant/${id}`;
  const screenUrl = `${origin}/screen/${id}`;

  return (
    <div className={`grid gap-3 ${isAdmin ? 'lg:grid-cols-3' : 'sm:grid-cols-2'}`} dir="rtl">
      <Axis title="العميل" subtitle="ما يراه الضيف عند الطلب أو الانتظار">
        <LinkRow
          title="صفحة المنشأة وقائمة الطعام"
          desc="الرابط الذي تشاركه مع العملاء"
          href={`/restaurant/${id}`}
          external
          copyValue={customerUrl}
        />
        <LinkRow title="طلباتي الجارية" desc="متابعة حالة الطلب" href="/orders" />
      </Axis>

      <Axis title="الفرع" subtitle="التشغيل اليومي داخل الفرع">
        <LinkRow
          title="شاشة نداء الفرع"
          desc="تُعرض على شاشة في الفرع لنداء الأرقام"
          href={`/screen/${id}`}
          external
          copyValue={screenUrl}
        />
        <LinkRow title="لوحة تشغيل الفرع" desc="الطلبات والانتظار والنداءات" href="/restaurant-dashboard" />
      </Axis>

      {isAdmin && (
        <Axis title="الإدارة" subtitle="إعدادات المنصة وبيانات المنشآت">
          <LinkRow title="لوحة إدارة الموقع" desc="المنشآت وبيانات التواصل والشروط" href="/admin" />
          <LinkRow title="الشروط وسياسة الخصوصية" desc="الصفحات العامة كما تظهر للعميل" href="/terms" />
        </Axis>
      )}
    </div>
  );
}
