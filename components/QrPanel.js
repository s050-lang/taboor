'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { SITE_URL } from '@/lib/site';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default function QrPanel({ restaurant }) {
  const url = `${SITE_URL}/restaurant/${restaurant.id}`;
  const title = restaurant.branch_name ? `${restaurant.name} — ${restaurant.branch_name}` : restaurant.name;
  const [png, setPng] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(url, {
      width: 1024,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#1C1917', light: '#FFFFFF' },
    }).then(setPng);
  }, [url]);

  function download() {
    const a = document.createElement('a');
    a.href = png;
    a.download = `taboor-qr-${restaurant.id.slice(0, 8)}.png`;
    a.click();
  }

  function print() {
    const w = window.open('', '_blank', 'width=640,height=860');
    if (!w) return;
    w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>QR</title>
<style>
  body{font-family:Tahoma,Arial,sans-serif;text-align:center;margin:0;padding:40px;color:#1C1917}
  h1{font-size:34px;margin:0 0 6px} p{margin:6px 0;font-size:20px}
  img{width:420px;height:420px;margin:24px 0}
  .brand{font-size:18px;color:#C2410C;font-weight:bold}.url{font-size:14px;color:#57534e;direction:ltr}
</style></head><body>
  <h1>${esc(title)}</h1>
  <p>امسح الرمز واطلب مسبقاً — الدفع عند الاستلام</p>
  <img src="${png}" onload="setTimeout(function(){window.print()},200)" alt="QR">
  <p class="brand">طابور | TABOOR</p>
  <p class="url">${esc(url)}</p>
</body></html>`);
    w.document.close();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-line bg-white p-6 text-center">
      <h2 className="font-display text-xl font-bold">رمز QR للطلب السريع</h2>
      <p className="mt-1 text-sm text-ink/60">ضعه على الكاشير أو الطاولات، ليطلب الزبون مباشرة بمسحه.</p>

      <div className="mx-auto mt-5 h-64 w-64">
        {png ? <img src={png} alt={`رمز QR لصفحة ${title}`} className="h-64 w-64" /> : <p className="pt-24 text-ink/60">جاري التوليد...</p>}
      </div>

      <p className="mt-3 break-all text-xs text-ink/60" dir="ltr">
        {url}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <button onClick={download} disabled={!png} className="rounded-xl bg-pine py-2.5 font-bold text-white hover:bg-pine-dark disabled:opacity-50">
          تحميل PNG
        </button>
        <button onClick={print} disabled={!png} className="rounded-xl border border-pine py-2.5 font-bold text-pine hover:bg-pine-soft disabled:opacity-50">
          طباعة
        </button>
      </div>
      <button onClick={copy} className="mt-3 text-sm text-pine underline">
        {copied ? 'تم النسخ ✓' : 'نسخ الرابط'}
      </button>
    </div>
  );
}
