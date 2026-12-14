'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { SITE_URL } from '@/lib/site';

export default function TableQrGenerator({ restaurant }) {
  const [tableNumber, setTableNumber] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const baseUrl = `${SITE_URL}/restaurant/${restaurant.id}`;
  const fullUrl = tableNumber.trim()
    ? `${baseUrl}?table=${encodeURIComponent(tableNumber.trim())}`
    : baseUrl;

  useEffect(() => {
    QRCode.toDataURL(fullUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#1F4E3D', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [fullUrl]);

  function copyLink() {
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-sm space-y-4">
      <div>
        <h3 className="font-display text-lg font-bold text-ink">
          باركود الطاولات أو الاستلام السريع
        </h3>
        <p className="text-xs text-ink/65 mt-1">
          اترك خانة الطاولة فارغة لباركود الكاشير العام، أو اكتب رقم الطاولة لإنشاء باركود مخصص لها.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          placeholder="رقم الطاولة (اختياري، مثال: 5)"
          value={tableNumber}
          onChange={(e) => setTableNumber(e.target.value)}
          className="flex-1 min-w-[12rem] rounded-xl border border-line bg-cream/40 px-3.5 py-2 text-sm focus:border-pine focus:outline-none"
        />
        {tableNumber && (
          <button
            type="button"
            onClick={() => setTableNumber('')}
            className="rounded-xl border border-line px-3 py-2 text-xs text-ink/70 hover:bg-cream"
          >
            مسح الرقم
          </button>
        )}
      </div>

      {qrDataUrl && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-cream/30 p-5 text-center">
          <p className="font-display text-base font-extrabold text-pine mb-1">
            {restaurant.name}
          </p>
          <span className="mb-3 inline-block rounded-full bg-pine/10 px-3 py-0.5 text-xs font-bold text-pine">
            {tableNumber.trim() ? `طاولة رقم (${tableNumber.trim()})` : 'اطلب واستلم بدون انتظار'}
          </span>

          <img
            src={qrDataUrl}
            alt="رمز QR للطلب"
            className="h-52 w-52 rounded-xl border border-line bg-white p-2 shadow-sm"
          />

          <p className="mt-3 text-[11px] text-ink/60">
            امسح الكود بكاميرا الجوال لتصفح المنيو والطلب فوراً
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <a
              href={qrDataUrl}
              download={`QR-${restaurant.name}${tableNumber ? `-table-${tableNumber}` : ''}.png`}
              className="rounded-full bg-pine px-4 py-2 text-xs font-bold text-white hover:bg-pine-dark"
            >
              تحميل صورة الباركود
            </a>
            <button
              type="button"
              onClick={copyLink}
              className="rounded-full border border-line bg-white px-4 py-2 text-xs font-bold text-ink hover:bg-cream"
            >
              {copied ? '✓ تم نسخ الرابط' : 'نسخ الرابط'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
