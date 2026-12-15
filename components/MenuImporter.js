'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function MenuImporter({ restaurantId, onImported }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('url');
  const [url, setUrl] = useState('');
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [previewItems, setPreviewItems] = useState([]);

  async function handleExtract(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setPreviewItems([]);

    try {
      const res = await fetch('/api/import-menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: mode === 'url' ? url.trim() : '',
          rawText: mode === 'text' ? rawText.trim() : '',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'تعذّر تحليل المنيو.');
      } else if (!data.items || data.items.length === 0) {
        setError('لم يتم العثور على أصناف واضحة. جرّب لصق نص المنيو مباشرة.');
      } else {
        setPreviewItems(
          data.items.map((item, idx) => ({
            id: idx,
            name: String(item.name || '').trim(),
            price: Number(item.price) || 0,
            category: String(item.category || '').trim(),
            description: String(item.description || '').trim(),
            image_url: String(item.image_url || '').trim(),
            selected: true,
          }))
        );
      }
    } catch {
      setError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  }

  function updatePreviewItem(id, patch) {
    setPreviewItems((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function handleSaveAll() {
    const selected = previewItems.filter((i) => i.selected && i.name);
    if (selected.length === 0) {
      setError('اختر صنفاً واحداً على الأقل للحفظ.');
      return;
    }

    setSaving(true);
    setError('');

    const rows = selected.map((item) => ({
      restaurant_id: restaurantId,
      name: item.name,
      category: item.category || null,
      description: item.description || null,
      price: Number(item.price) || 0,
      image_url: item.image_url || null,
    }));

    const { error: insertErr } = await supabase.from('menu_items').insert(rows);
    setSaving(false);

    if (insertErr) {
      setError(`تعذّر حفظ الأصناف: ${insertErr.message}`);
    } else {
      setPreviewItems([]);
      setUrl('');
      setRawText('');
      setOpen(false);
      if (onImported) await onImported();
    }
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pine/30 bg-pine/5 p-4">
        <div>
          <h3 className="font-display text-base font-bold text-pine">✨ استيراد المنيو بالذكاء الاصطناعي</h3>
          <p className="text-xs text-ink/70">أضف جميع أصناف مطعمك وأسعارها وصورها تلقائياً من رابط المنيو أو النص في ثوانٍ.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-xl bg-pine px-4 py-2 text-sm font-bold text-white hover:bg-pine-dark"
        >
          استيراد من رابط أو نص
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-pine/40 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-pine">✨ استيراد المنيو بالذكاء الاصطناعي</h3>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-bold text-ink/50 hover:text-ink underline"
        >
          إغلاق
        </button>
      </div>

      <div className="flex gap-2 border-b border-line pb-2 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            setMode('url');
            setError('');
          }}
          className={`rounded-lg px-3 py-1.5 ${mode === 'url' ? 'bg-pine text-white' : 'bg-line/50 text-ink/70'}`}
        >
          عبر رابط المنيو (URL)
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('text');
            setError('');
          }}
          className={`rounded-lg px-3 py-1.5 ${mode === 'text' ? 'bg-pine text-white' : 'bg-line/50 text-ink/70'}`}
        >
          عبر لصق نص المنيو
        </button>
      </div>

      <form onSubmit={handleExtract} className="space-y-3">
        {mode === 'url' ? (
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-pine"
            dir="ltr"
          />
        ) : (
          <textarea
            rows={4}
            required
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="الصق هنا قائمة الطعام والأسعار (مثال: بروستد حراق 24 ريال، مسحب عادي 22 ريال...)"
            className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-pine"
          />
        )}

        {error && <p className="rounded-lg bg-danger/10 p-2.5 text-xs text-danger">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-pine px-5 py-2.5 text-sm font-bold text-white hover:bg-pine-dark disabled:opacity-60"
        >
          {loading ? 'جاري التحليل وتجهيز الصور...' : 'استخراج الأصناف والصور تلقائياً'}
        </button>
      </form>

      {previewItems.length > 0 && (
        <div className="space-y-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-ink">
              تم استخراج ({previewItems.filter((i) => i.selected).length}) صنف بالصور — راجعها قبل الاعتماد:
            </p>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'جاري الإضافة...' : '✓ اعتماد وإضافة الكل للمنيو'}
            </button>
          </div>

          <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
            {previewItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center gap-2.5 rounded-xl border border-line bg-cream/30 p-2.5 text-xs"
              >
                <input
                  type="checkbox"
                  checked={item.selected}
                  onChange={(e) => updatePreviewItem(item.id, { selected: e.target.checked })}
                  className="h-4 w-4 accent-pine"
                />
                {item.image_url && (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-12 w-12 rounded-lg border border-line bg-white object-cover"
                  />
                )}
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => updatePreviewItem(item.id, { name: e.target.value })}
                  placeholder="اسم الصنف"
                  className="min-w-[130px] flex-1 rounded-lg border border-line bg-white px-2 py-1.5 font-bold"
                />
                <input
                  type="text"
                  value={item.category}
                  onChange={(e) => updatePreviewItem(item.id, { category: e.target.value })}
                  placeholder="التصنيف"
                  className="w-28 rounded-lg border border-line bg-white px-2 py-1.5"
                />
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={item.price}
                  onChange={(e) => updatePreviewItem(item.id, { price: e.target.value })}
                  className="w-20 rounded-lg border border-line bg-white px-2 py-1.5 text-center font-bold"
                  dir="ltr"
                />
                <span>ر.س</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
