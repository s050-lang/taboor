'use client';

import { useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

function compressLogo(file, maxSize = 400) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) { h = Math.round((h * maxSize) / w); w = maxSize; }
          else { w = Math.round((w * maxSize) / h); h = maxSize; }
        }
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function RestaurantLogoUploader({ restaurant, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  async function handleSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const logoUrl = await compressLogo(file, 400);
      const { error } = await supabase
        .from('restaurants')
        .update({ logo_url: logoUrl })
        .eq('id', restaurant.id);
      if (!error && onUpdated) onUpdated(logoUrl);
    } catch {
      alert('تعذّر تحديث الشعار.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      {restaurant.logo_url ? (
        <img src={restaurant.logo_url} alt={restaurant.name} className="h-16 w-16 rounded-2xl border border-line object-cover shadow-sm" />
      ) : (
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-pine-soft font-display text-2xl font-bold text-pine border border-line">
          {restaurant.name?.slice(0, 1)}
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" onChange={handleSelect} className="hidden" />
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        className="text-[11px] font-bold text-pine hover:underline disabled:opacity-50"
      >
        {busy ? 'جاري الحفظ...' : '📷 تغيير الشعار'}
      </button>
    </div>
  );
}
