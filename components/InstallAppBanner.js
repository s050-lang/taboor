'use client';

import { useEffect, useState } from 'react';

export default function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    // إخفاء الشريط إذا كان التطبيق مثبتاً مسبقاً أو أغلقه المستخدم
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (isStandalone || sessionStorage.getItem('pwa_dismissed')) return;

    setDismissed(false);

    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIos) setShowIosGuide(true);

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  function handleDismiss() {
    setDismissed(true);
    sessionStorage.setItem('pwa_dismissed', '1');
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setDismissed(true);
    setDeferredPrompt(null);
  }

  if (dismissed || (!deferredPrompt && !showIosGuide)) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl border border-pine/30 bg-white p-3.5 shadow-xl">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine font-display text-lg font-bold text-white">
            ط
          </div>
          <div>
            <p className="text-sm font-bold text-ink">ثبّت تطبيق طابور على جوالك</p>
            {showIosGuide && !deferredPrompt ? (
              <p className="text-[11px] text-ink/70">
                اضغط زر المشاركة <strong>⎋</strong> بالأسفل ثم <strong>"إضافة إلى الشاشة الرئيسية"</strong>
              </p>
            ) : (
              <p className="text-[11px] text-ink/65">وصول أسرع بدون متصفح وتنبيهات فورية</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="rounded-xl bg-pine px-3 py-1.5 text-xs font-bold text-white hover:bg-pine-dark"
            >
              تثبيت
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            className="rounded-lg px-2 py-1 text-xs font-bold text-ink/40 hover:text-ink"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
