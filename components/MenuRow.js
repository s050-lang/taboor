'use client';

import { useRef, useState } from 'react';
import MenuOptionsEditor from './MenuOptionsEditor';

const field = 'w-full rounded-xl border border-line bg-white px-3 py-2 outline-none focus:border-pine';

function compressImage(file, maxSize = 600) {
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
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function MenuRow({ item, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name || '');
  const [category, setCategory] = useState(item.category || '');
  const [description, setDescription] = useState(item.description || '');
  const [price, setPrice] = useState(String(item.price));
  const [options, setOptions] = useState(Array.isArray(item.options) ? item.options : []);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const priceDirty = !editing && Number(price) !== Number(item.price) && price !== '' && Number(price) >= 0;

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await compressImage(file, 600);
      await onUpdate(item.id, { image_url: url });
    } catch {
      alert('تعذّر قراءة الصورة.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    await onUpdate(item.id, {
      name: name.trim(),
      category: category.trim() || null,
      description: description.trim() || null,
      price: Number(price) || 0,
      options,
    });
    setSaving(false);
    setEditing(false);
  }

  function handleCancel() {
    setName(item.name || '');
    setCategory(item.category || '');
    setDescription(item.description || '');
    setPrice(String(item.price));
    setOptions(Array.isArray(item.options) ? item.options : []);
    setEditing(false);
  }

  return (
    <li className={`rounded-2xl border border-line bg-white p-3 ${item.is_available ? '' : 'opacity-60'}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-col items-center gap-1">
          {item.image_url ? (
            <img src={item.image_url} alt={item.name} className="h-14 w-14 rounded-lg border border-line object-cover" />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-line bg-cream/40 text-xs text-ink/40">بدون صورة</div>
          )}
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
          <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="text-[11px] font-bold text-pine hover:underline">
            {uploading ? 'جاري الرفع...' : '📷 تغيير الصورة'}
          </button>
        </div>

        <div className="min-w-[8rem] flex-1">
          <p className="font-bold">{item.name}</p>
          <p className="text-xs text-ink/60">
            {item.category || 'بدون تصنيف'}
            {Array.isArray(item.options) && item.options.length > 0 && ` • ${item.options.length} خيارات`}
          </p>
        </div>

        {!editing && (
          <div className="flex items-center gap-2">
            <input type="number" min="0" step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} className="w-24 rounded-lg border border-line px-2 py-1.5 text-center" dir="ltr" />
            <span className="text-xs text-ink/60">ر.س</span>
            {priceDirty && (
              <button type="button" onClick={() => onUpdate(item.id, { price: Number(price) })} className="rounded-lg bg-pine px-3 py-1.5 text-sm font-medium text-white">حفظ</button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => (editing ? handleCancel() : setEditing(true))} className="rounded-full border border-line px-3 py-1.5 text-xs font-bold text-ink/80 hover:bg-cream">
            {editing ? 'إلغاء' : '✏️ تعديل وخيارات'}
          </button>
          <button type="button" onClick={() => onUpdate(item.id, { is_available: !item.is_available })} className={`rounded-full px-3 py-1.5 text-xs font-medium ${item.is_available ? 'bg-pine-soft text-pine' : 'bg-line text-ink/60'}`}>
            {item.is_available ? 'متوفرة' : 'غير متوفرة'}
          </button>
          <button type="button" onClick={() => window.confirm(`حذف "${item.name}"؟`) && onDelete(item.id)} className="text-xs text-danger underline">حذف</button>
        </div>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="mt-3 space-y-2.5 border-t border-line pt-3 text-sm">
          <div className="grid gap-2 sm:grid-cols-3">
            <input className={field} placeholder="اسم الوجبة" required value={name} onChange={(e) => setName(e.target.value)} />
            <input className={field} placeholder="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)} />
            <input className={field} placeholder="السعر" type="number" min="0" step="0.5" required value={price} onChange={(e) => setPrice(e.target.value)} dir="ltr" />
          </div>
          <textarea className={field} placeholder="وصف الوجبة" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          <MenuOptionsEditor options={options} onChange={setOptions} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={handleCancel} className="rounded-xl border border-line px-4 py-1.5 text-xs font-bold text-ink/70">إلغاء</button>
            <button type="submit" disabled={saving} className="rounded-xl bg-pine px-4 py-1.5 text-xs font-bold text-white hover:bg-pine-dark">
              {saving ? 'جاري الحفظ...' : '✓ حفظ التعديلات'}
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
