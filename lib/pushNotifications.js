import { supabase } from './supabase';

// تحويل مفتاح VAPID العام إلى الصيغة المطلوبة للمتصفح
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// تسجيل الـ Service Worker وطلب الإذن وحفظ الاشتراك في Supabase
export async function registerPushSubscription({ userId = null, restaurantId = null, role = 'customer' } = {}) {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (vapidPublicKey && 'PushManager' in window) {
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });

        await supabase.from('push_subscriptions').upsert(
          {
            user_id: userId,
            restaurant_id: restaurantId,
            role,
            endpoint: sub.endpoint,
            subscription: sub.toJSON(),
          },
          { onConflict: 'endpoint' }
        );
      }
    } catch {
      // المتصفح يعمل بالإشعارات المحلية حتى لو تعذر Web Push
    }
  }

  return 'granted';
}

// إرسال إشعار نظام فوري (يعمل في الخلفية وعلى شاشة القفل)
export async function sendSystemNotification({ title, body, url = '/', tag = 'taboor-notif' }) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  if ('vibrate' in navigator) {
    navigator.vibrate([250, 120, 250]);
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      if (reg) {
        await reg.showNotification(title, {
          body,
          tag,
          renotify: true,
          requireInteraction: true,
          vibrate:,
          data: { url },
        });
        return;
      }
    }
    new Notification(title, { body, tag });
  } catch {
    // تجاهل بصمت
  }
}
