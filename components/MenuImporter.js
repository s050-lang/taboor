'use client';

import { useMemo, useState } from 'react';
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

  const selectedCount = useMemo(
    () => previewItems.filter((item) => item.selected && item.name.trim()).length,
    [previewItems]
  );

  const allSelected = useMemo(
    () => previewItems.length > 0 && previewItems.every((item) => item.selected),
    [previewItems]
  );

  async function handleExtract(e) {
    e.preventDefault();
    if (loading) return;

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
        setError(data?.error || 'تعذّر تحليل المنيو.');
        return;
      }

      if (!Array.isArray(data?.items) || data.items.length === 0) {
        setError('لم يتم العثور على أصناف واضحة. جرّب لصق نص المنيو مباشرة.');
        return;
      }

      setPreviewItems(
        data.items.map((item, idx) => ({
          id: `${Date.now()}-${idx}`,
          name: String(item.name || '').trim(),
          price: Math.max(0, Number(item.price) || 0),
          category: String(item.category || '').trim(),
          description: String(item.description || '').trim(),
          image_url: String(item.image_url || '').trim(),
          selected: true,
        }))
      );
    } catch {
      setError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  }

  function updatePreviewItem(id, patch) {
    setPreviewItems((list) =>
      list.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  function toggleSelectAll() {
    const nextValue = !allSelected;
    setPreviewItems((list) => list.map((item) => ({ ...item, selected: nextValue })));
  }

  async function handleSaveAll() {
    if (saving || !restaurantId) return;

    const selected = previewItems.filter((i) => i.selected && i.name.trim());
    if (selected.length === 0) {
      setError('اختر صنفاً واحداً على الأقل للحفظ.');
      return;
    }

    setSaving(true);
    setError('');

    const rows = selected.map((item) => ({
      restaurant_id: restaurantId,
      name: item.name.trim(),
      category: item.category.trim() || null,
      description: item.description.trim() || null,
      price: Math.max(0, Number(item.price) || 0),
      image_url: item.image_url.trim() || null,
    }));

    const { error: insertErr } = await supabase.from('menu_items').insert(rows);
    setSaving(false);

    if (insertErr) {
      setError(`تعذّر حفظ الأصناف: ${insertErr.message}`);
      return;
    }

    setPreviewItems([]);
    setUrl('');
    setRawText('');
    setOpen(false);
    await onImported?.();
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pine/30 bg-pine/5 p-4">
        <div>
          <h3 className="font-display text-base font-bold text-pine">
            استيراد المنيو الذكي
          </h3>
          <p className="text-xs text-ink/70">
            استخرج جميع أصناف مطعمك وأسعارها وتصنيفاتها تلقائياً من رابط المنيو أو النص في ثوانٍ.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-xl bg-pine px-4 py-2 text-sm font-bold text-white transition hover:bg-pine-dark"
        >
          استيراد من رابط أو نص
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-pine/40 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-pine">
          استيراد المنيو الذكي
        </h3>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-bold text-ink/50 underline transition hover:text-ink"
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
          className={`rounded-lg px-3 py-1.5 transition ${
            mode === 'url' ? 'bg-pine text-white' : 'bg-line/50 text-ink/70'
          }`}
        >
          عبر رابط المنيو (URL)
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('text');
            setError('');
          }}
          className={`rounded-lg px-3 py-1.5 transition ${
            mode === 'text' ? 'bg-pine text-white' : 'bg-line/50 text-ink/70'
          }`}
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
            placeholder="https://example.com/menu"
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

        {error && (
          <p className="rounded-lg bg-danger/10 p-2.5 text-xs font-medium text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-pine px-5 py-2.5 text-sm font-bold text-white transition hover:bg-pine-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'جاري تحليل المنيو...' : 'استخراج الأصناف والأسعار'}
        </button>
      </form>

      {previewItems.length > 0 && (
        <div className="space-y-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <p className="text-sm font-bold text-ink">
                الأصناف المستخرجة ({selectedCount} من {previewItems.length}):
              </p>
              <button
                type="button"
                onClick={toggleSelectAll}
                className="text-xs font-bold text-pine underline"
              >
                {allSelected ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving || selectedCount === 0}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'جاري الإضافة...' : `✓ اعتماد وإضافة (${selectedCount}) للمنيو`}
            </button>
          </div>

          <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
            {previewItems.map((item) => (
              <div
                key={item.id}
                className={`space-y-2 rounded-xl border p-3 text-xs transition ${
                  item.selected
                    ? 'border-line bg-cream/30'
                    : 'border-line/50 bg-paper/40 opacity-60'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={(e) =>
                      updatePreviewItem(item.id, { selected: e.target.checked })
                    }
                    className="h-4 w-4 accent-pine"
                  />

                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) =>
                      updatePreviewItem(item.id, { name: e.target.value })
                    }
                    placeholder="اسم الصنف"
                    className="min-w-[140px] flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 font-bold"
                  />

                  <input
                    type="text"
                    value={item.category}
                    onChange={(e) =>
                      updatePreviewItem(item.id, { category: e.target.value })
                    }
                    placeholder="التصنيف"
                    className="w-32 rounded-lg border border-line bg-white px-2.5 py-1.5"
                  />

                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={item.price}
                      onChange={(e) =>
                        updatePreviewItem(item.id, { price: e.target.value })
                      }
                      className="w-20 rounded-lg border border-line bg-white px-2 py-1.5 text-center font-bold"
                      dir="ltr"
                    />
                    <span className="font-medium text-ink/70">ر.س</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pr-6">
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      updatePreviewItem(item.id, { description: e.target.value })
                    }
                    placeholder="وصف مختصر للصنف (اختياري)"
                    className="min-w-[180px] flex-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] text-ink/80"
                  />

                  <input
                    type="url"
                    value={item.image_url}
                    onChange={(e) =>
                      updatePreviewItem(item.id, { image_url: e.target.value })
                    }
                    placeholder="رابط صورة حقيقية (اختياري)"
                    className="w-48 rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] text-ink/80"
                    dir="ltr"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
