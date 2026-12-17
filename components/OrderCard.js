'use client';

import { useEffect, useState } from 'react';
import { formatDateTime, formatPrice, normalizePhone, STATUS_LABELS } from '@/lib/format';
import { printCashierReceipt } from '@/lib/printReceipt';

const NEXT_STEP = {
  pending: { to: 'preparing', label: 'بدء التحضير' },
  preparing: { to: 'ready_for_pickup', label: 'جاهز للاستلام' },
  ready_for_pickup: { to: 'completed', label: 'تم التسليم' },
};

const ACTIVE = ['pending', 'preparing', 'ready_for_pickup'];
const NOTIFY = ['preparing', 'ready_for_pickup'];
const TIMEOUT_SECONDS = 120; // دقيقتان

function toIntlPhone(raw) {
  const digits = normalizePhone(raw || '').replace(/\D/g, '');
  if (/^05\d{8}$/.test(digits)) return `966${digits.slice(1)}`;
  if (/^5\d{8}$/.test(digits)) return `966${digits}`;
  if (/^9665\d{8}$/.test(digits)) return digits;
  if (/^009665\d{8}$/.test(digits)) return digits.slice(2);
  return null;
}

function whatsappMessage(o, restaurantName) {
  const hello = o.customer_name ? `مرحباً ${o.customer_name}،` : 'مرحباً،';
  const shop = restaurantName || 'منشأتنا';
  const num = `#${o.order_number}`;
  if (o.status === 'ready_for_pickup') {
    return `${hello} طلبك رقم ${num} من ${shop} جاهز للاستلام الآن! حياك الله.`;
  }
  return `${hello} طلبك رقم ${num} من ${shop} قيد التحضير الآن، وسنخبرك فور جاهزيته. حياك الله.`;
}

function formatCountdown(secondsLeft) {
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function OrderCard({
  order: o,
  restaurantName,
  hasNoShowWarning,
  busyId,
  onSetStatus,
  onTimeout,
}) {
  const [secondsLeft, setSecondsLeft] = useState(() => {
    if (o.status !== 'pending') return 0;
    const elapsed = Math.floor((Date.now() - new Date(o.created_at).getTime()) / 1000);
    return Math.max(0, TIMEOUT_SECONDS - elapsed);
  });

  useEffect(() => {
    if (o.status !== 'pending') return;

    const tick = () => {
      const elapsed = Math.floor((Date.now() - new Date(o.created_at).getTime()) / 1000);
      const remaining = Math.max(0, TIMEOUT_SECONDS - elapsed);
      setSecondsLeft(remaining);

      if (remaining === 0 && onTimeout) {
        onTimeout(o.id);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [o.id, o.status, o.created_at, onTimeout]);

  const next = NEXT_STEP[o.status];
  const intlPhone = NOTIFY.includes(o.status) ? toIntlPhone(o.customer_phone) : null;
  const waHref = intlPhone
    ? `https://wa.me/${intlPhone}?text=${encodeURIComponent(whatsappMessage(o, restaurantName))}`
    : null;

  const isUrgent = o.status === 'pending' && secondsLeft <= 30;
  const statusLabel =
    o.status === 'missed' ? 'لم يتم الرد (فائت)' : STATUS_LABELS[o.status] || o.status;

  return (
    <li
      className={`rounded-2xl bg-white p-4 transition ${
        o.status === 'pending'
          ? isUrgent
            ? 'border-2 border-danger shadow-sm'
            : 'border-2 border-saffron'
          : o.status === 'missed'
          ? 'border border-danger/30 bg-danger/[0.02]'
          : 'border border-line'
      }`}
    >
      {/* شريط العداد التنازلي للطلبات الجديدة */}
      {o.status === 'pending' && (
        <div
          className={`mb-3 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold ${
            isUrgent
              ? 'animate-pulse bg-danger/15 text-danger'
              : 'bg-saffron-soft text-amber-900'
          }`}
        >
          <span>⏳ مهلة قبول الطلب المتبقية</span>
          <span className="font-mono text-base tracking-wider" dir="ltr">
            {formatCountdown(secondsLeft)}
          </span>
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-bold text-pine" dir="ltr">
            #{o.order_number}
          </p>
          <p className="text-xs text-ink/60">{formatDateTime(o.created_at)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => printCashierReceipt(o, restaurantName)}
            className="rounded-full border border-line bg-cream/60 px-3 py-1 text-xs font-bold text-ink hover:bg-cream"
          >
            🖨️ طباعة
          </button>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              o.status === 'no_show' || o.status === 'missed'
                ? 'bg-danger/15 font-bold text-danger'
                : 'bg-pine-soft text-pine'
            }`}
          >
            {statusLabel}
          </span>
        </div>
      </div>

      {hasNoShowWarning && ACTIVE.includes(o.status) && (
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-bold text-danger">
          <span>⚠️</span>
          <span>تنبيه: العميل لم يستلم الطلب السابق</span>
        </div>
      )}

      <p className="mt-2 text-sm">
        {o.customer_name || 'عميل'}{' '}
        {o.customer_phone && (
          <a href={`tel:${o.customer_phone}`} className="text-pine underline" dir="ltr">
            {o.customer_phone}
          </a>
        )}
      </p>

      <ul className="mt-3 divide-y divide-line text-sm">
        {(o.order_items || []).map((it) => (
          <li key={it.id} className="py-1.5">
            <div className="flex justify-between">
              <span>
                {it.quantity} × {it.item_name}
              </span>
              <span className="text-ink/60">{formatPrice(it.line_total)}</span>
            </div>
            {it.selected_options && (
              <p className="text-xs font-medium text-pine">+ {it.selected_options}</p>
            )}
          </li>
        ))}
      </ul>

      {Number(o.discount_amount) > 0 && (
        <p className="mt-2 flex justify-between text-xs font-bold text-emerald-700">
          <span>كوبون خصم ({o.promo_code})</span>
          <span>- {formatPrice(o.discount_amount)}</span>
        </p>
      )}

      {o.notes && <p className="mt-2 rounded-lg bg-saffron-soft p-2 text-sm">ملاحظة: {o.notes}</p>}

      {o.rating && (
        <div className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
          <strong>تقييم العميل:</strong> {'★'.repeat(o.rating)}
          {o.review_comment && ` — "${o.review_comment}"`}
        </div>
      )}

      <p className="mt-3 flex justify-between font-bold">
        <span>الإجمالي</span>
        <span>{formatPrice(o.total)}</span>
      </p>

      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className={`mt-4 flex items-center justify-center gap-2 rounded-xl py-2.5 font-bold transition ${
            o.status === 'ready_for_pickup'
              ? 'bg-[#1EA952] text-white hover:bg-[#178f44]'
              : 'border border-[#1EA952] bg-white text-[#178f44] hover:bg-[#E8F7EE]'
          }`}
        >
          💬 إشعار واتساب للعميل
        </a>
      )}

      {next && (
        <div className="mt-3 flex gap-2">
          <button
            onClick={() => onSetStatus(o.id, next.to)}
            disabled={busyId === o.id}
            className="flex-1 rounded-xl bg-pine py-2.5 font-bold text-white hover:bg-pine-dark disabled:opacity-60"
          >
            {next.label}
          </button>
          {o.status === 'ready_for_pickup' ? (
            <button
              onClick={() =>
                window.confirm('تأكيد أن العميل لم يستلم هذا الطلب؟') && onSetStatus(o.id, 'no_show')
              }
              disabled={busyId === o.id}
              className="rounded-xl border border-danger/40 bg-danger/5 px-3 text-xs font-bold text-danger hover:bg-danger/15 disabled:opacity-60"
            >
              ⚠️ لم يستلم الطلب
            </button>
          ) : (
            <button
              onClick={() =>
                window.confirm('إلغاء هذا الطلب؟') && onSetStatus(o.id, 'cancelled')
              }
              disabled={busyId === o.id}
              className="rounded-xl border border-danger/40 px-4 text-sm text-danger hover:bg-danger/10 disabled:opacity-60"
            >
              إلغاء
            </button>
          )}
        </div>
      )}
    </li>
  );
}
