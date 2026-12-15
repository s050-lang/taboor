'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import MenuImporter from './MenuImporter';

const field = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 outline-none focus:border-pine';
const empty = { name: '', category: '', description: '', price: '', image_url: '' };

function compressImageToDataUrl(file, maxSize = 600) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          } else {
            w = Math.round((w * maxSize) / h);
            h = maxSize;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function MenuRow({ item, onUpdate, onDelete }) {
  const [price, setPrice] = useState(String(item.price));
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const dirty = Number(price) !== Number(item.price) && price !== '' && Number(price) >= 0;

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressedUrl = await compressImageToDataUrl(file, 600);
      await onUpdate(item.id, { image_url: compressedUrl });
    } catch {
      alert('تعذّر قراءة الصورة المختارة.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <li className={`flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3 ${item.is_available ? '' : 'opacity-60'}`}>
      <div className="flex flex-col items-center gap-1">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="h-14 w-14 rounded-lg border border-line object-cover" />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-line bg-cream/40 text-xs text-ink/40">
            بدون صورة
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="text-[11px] font-bold text-pine hover:underline disabled:opacity-50"
        >
          {uploading ? 'جاري الرفع...' : '📷 تغيير الصورة'}
        </button>
      </div>

      <div className="min-w-[8rem] flex-1">
        <p className="font-bold">{item.name}</p>
        <p className="text-xs text-ink/60">{item.category || 'بدون تصنيف'}</p>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="number"
          min="0"
          step="0.5"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-24 rounded-lg border border-line px-2 py-1.5 text-center"
          aria-label="السعر"
          dir="ltr"
        />
        <span className="text-xs text-ink/60">ر.س</span>
        {dirty && (
          <button
            onClick={() => onUpdate(item.id, { price: Number(price) })}
            className="rounded-lg bg-pine px-3 py-1.5 text-sm font-medium text-white"
          >
            حفظ
          </button>
        )}
      </div>

      <button
        onClick={() => onUpdate(item.id, { is_available: !item.is_available })}
        className={`rounded-full px-3 py-1.5 text-sm font-medium ${
          item.is_available ? 'bg-pine-soft text-pine' : 'bg-line text-ink/60'
        }`}
      >
        {item.is_available ? 'متوفرة' : 'غير متوفرة'}
      </button>

      <button onClick={() => window.confirm(`حذف "${item.name}"؟`) && onDelete(item.id)} className="text-sm text-danger underline">
        حذف
      </button>
    </li>
  );
}

export default function MenuManager({ restaurantId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('menu_items')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('category', { nullsFirst: false })
      .order('name');
    setItems(data || []);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function addItem(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.from('menu_items').insert({
      restaurant_id: restaurantId,
      name: form.name.trim(),
      category: form.category.trim() || null,
      description: form.description.trim() || null,
      price: Number(form.price),
      image_url: form.image_url.trim() || null,
    });
    if (error) setError('تعذّرت إضافة الوجبة، تأكد من البيانات.');
    else {
      setForm(empty);
      await load();
    }
    setBusy(false);
  }

  async function updateItem(id, patch) {
    setError('');
    const { error } = await supabase.from('menu_items').update(patch).eq('id', id);
    if (error) setError('تعذّر حفظ التعديل.');
    else setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }

  async function deleteItem(id) {
    setError('');
    const { error } = await supabase.from('menu_items').delete().eq('id', id);
    if (error) setError('تعذّر حذف الوجبة.');
    else setItems((list) => list.filter((i) => i.id !== id));
  }

  return (
    <div className="space-y-6">
      <MenuImporter restaurantId={restaurantId} onImported={load} />
      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        <form onSubmit={addItem} className="h-fit space-y-3 rounded-2xl border border-line bg-white p-4">
          <h2 className="font-display text-xl font-bold">إضافة وجبة جديدة</h2>
          <input className={field} placeholder="اسم الوجبة" required value={form.name} onChange={set('name')} />
          <input className={field} placeholder="التصنيف (مثال: مشويات)" value={form.category} onChange={set('category')} />
          <textarea className={field} placeholder="الوصف" rows={2} value={form.description} onChange={set('description')} />
          <input
            className={field}
            placeholder="السعر بالريال"
            type="number"
            min="0"
            step="0.5"
            required
            value={form.price}
            onChange={set('price')}
            dir="ltr"
          />
          <input className={field} placeholder="رابط الصورة (اختياري)" type="url" value={form.image_url} onChange={set('image_url')} dir="ltr" />
          {error && <p className="rounded-lg bg-danger/10 p-2 text-sm text-danger">{error}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-pine py-2.5 font-bold text-white hover:bg-pine-dark disabled:opacity-60">
            {busy ? 'جاري الإضافة...' : 'إضافة الوجبة'}
          </button>
        </form>

        <div>
          <h2 className="mb-3 font-display text-xl font-bold">وجبات المنيو ({items.length})</h2>
          {loading && <p className="text-ink/60">جاري التحميل...</p>}
          {!loading && items.length === 0 && (
            <p className="rounded-xl border border-dashed border-line p-8 text-center text-ink/60">
              لا توجد وجبات بعد. أضف أول وجبة من النموذج.
            </p>
          )}
          <ul className="space-y-3">
            {items.map((item) => (
              <MenuRow key={item.id} item={item} onUpdate={updateItem} onDelete={deleteItem} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
