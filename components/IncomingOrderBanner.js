'use client';

import { useEffect, useRef, useState } from 'react';
import { formatPrice, normalizePhone } from '@/lib/format';
import { registerPushSubscription, sendSystemNotification } from '@/lib/pushNotifications';

export default function IncomingOrderBanner({
  orders = [],
  restaurantId,
  flaggedPhones,
  busyId,
  onAccept,
  onReject,
}) {
  const [notifPerm, setNotifPerm] = useState('default');
  const seenRef = useRef(new Set());
  const firstRef = useRef(true);

  const pendingOrders = orders.filter((o) => o.status === 'pending');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPerm(Notification.permission);
      if (Notification.permission === 'granted' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
    }
  }, []);

  // وميض عنوان تبويب المتصفح عند وجود طلبات جديدة لتنبيه الكاشير من أي متصفح أو برنامج آخر
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const originalTitle = 'لوحة تحكم المنشأة | طابور';

    if (pendingOrders.length === 0) {
      document.title = originalTitle;
      return;
    }

    let toggle = false;
    const blink = setInterval(() => {
      toggle = !toggle;
      document.title = toggle
        ? `(${pendingOrders.length}) طلب جديد بانتظار القبول! | طابور`
        : originalTitle;
    }, 1200);

    return () => {
      clearInterval(blink);
      document.title = originalTitle;
    };
  }, [pendingOrders.length]);

  useEffect(() => {
    if (firstRef.current) {
      pendingOrders.forEach((o) => seenRef.current.add(o.id));
      firstRef.current = false;
      return;
    }

    pendingOrders.forEach((o) => {
      if (!seenRef.current.has(o.id)) {
        seenRef.current.add(o.id);
        const cleanPhone = normalizePhone(o.customer_phone);
        const isFlagged = cleanPhone && flaggedPhones?.has(cleanPhone);

        sendSystemNotification({
          title: `طلب جديد #${o.order_number}${isFlagged ? ' (تنبيه: لم يستلم السابق)' : ''}`,
          body: `${o.customer_name || 'عميل'} • الإجمالي: ${formatPrice(o.total)}`,
          url: '/restaurant-dashboard',
          tag: `order-${o.id}`,
        });
      }
    });
  }, [pendingOrders, flaggedPhones]);

  async function enableNotifications() {
    const res = await registerPushSubscription({
      restaurantId,
      role: 'cashier',
    });
    setNotifPerm(res);
  }

  return (
    <div className="mb-4 space-y-2.5" dir="rtl">
      {notifPerm === 'default' && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-pine/30 bg-pine/5 px-3.5 py-2.5 text-xs">
          <span className="font-medium text-ink">
            فعّل إشعارات سطح المكتب لتصلك الطلبات الجديدة فوراً حتى أثناء العمل على نظام الكاشير
          </span>
          <button
            type="button"
            onClick={enableNotifications}
            className="shrink-0 rounded-lg bg-pine px-3.5 py-1.5 font-bold text-white hover:bg-pine-dark"
          >
            تفعيل الإشعارات
          </button>
        </div>
      )}

      {pendingOrders.length > 0 && (
        <div className="sticky top-17 z-20 space-y-2">
          {pendingOrders.map((o) => {
            const cleanPhone = normalizePhone(o.customer_phone);
            const hasWarning = Boolean(cleanPhone && flaggedPhones?.has(cleanPhone));
            const summary = (o.order_items || [])
              .map((it) => `${it.quantity}× ${it.item_name}`)
              .join('، ');

            return (
              <div key={o.id} className="rounded-2xl border-2 border-saffron bg-white p-3.5 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="animate-pulse rounded-lg bg-saffron px-2.5 py-1 font-display text-base font-black text-ink"
                      dir="ltr"
                    >
                      #{o.order_number}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-ink">
                        {o.customer_name || 'عميل'} •{' '}
                        <span className="text-pine">{formatPrice(o.total)}</span>
                      </p>
                      <p className="line-clamp-1 text-xs text-ink/60">{summary}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => onAccept(o.id)}
                      className="rounded-xl bg-pine px-4 py-2 text-xs font-bold text-white hover:bg-pine-dark disabled:opacity-50"
                    >
                      قبول الطلب
                    </button>
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() =>
                        window.confirm(`رفض الطلب #${o.order_number}؟`) && onReject(o.id)
                      }
                      className="rounded-xl border border-danger/40 bg-danger/5 px-3 py-2 text-xs font-bold text-danger hover:bg-danger/15 disabled:opacity-50"
                    >
                      رفض
                    </button>
                  </div>
                </div>

                {hasWarning && (
                  <div className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-xs font-bold text-danger">
                    تحذير: هذا العميل لم يستلم الطلب السابق
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
