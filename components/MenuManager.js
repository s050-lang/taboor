'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import MenuImporter from './MenuImporter';
import MenuOptionsEditor from './MenuOptionsEditor';
import MenuRow from './MenuRow';

const INPUT_CLASS =
  'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none transition focus:border-pine';

const INITIAL_FORM = {
  name: '',
  category: '',
  description: '',
  price: '',
  image_url: '',
  options: [],
};

export default function MenuManager({ restaurantId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(INITIAL_FORM);
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadItems = useCallback(
    async (isCancelled = () => false) => {
      if (!restaurantId) {
        if (!isCancelled()) {
          setItems([]);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from('menu_items')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('category', { nullsFirst: false })
        .order('name');

      if (isCancelled()) return;

      if (fetchError) {
        setError('تعذّر تحميل وجبات المنيو حاليًا.');
        setItems([]);
      } else {
        setItems(data || []);
      }
      setLoading(false);
    },
    [restaurantId]
  );

  useEffect(() => {
    let cancelled = false;
    loadItems(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadItems]);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleAddItem(e) {
    e.preventDefault();
    if (busy || !restaurantId) return;

    setError('');
    const cleanName = form.name.trim();
    const numericPrice = Number(form.price);

    if (!cleanName) {
      setError('يرجى إدخال اسم الوجبة.');
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError('يرجى إدخال سعر صحيح بالريال.');
      return;
    }

    setBusy(true);

    const payload = {
      restaurant_id: restaurantId,
      name: cleanName,
      category: form.category.trim() || null,
      description: form.description.trim() || null,
      price: numericPrice,
      image_url: form.image_url.trim() || null,
      options: Array.isArray(form.options) ? form.options : [],
    };

    const { error: insertError } = await supabase.from('menu_items').insert(payload);

    setBusy(false);

    if (insertError) {
      setError('تعذّرت إضافة الوجبة، تأكد من البيانات.');
      return;
    }

    setForm(INITIAL_FORM);
    await loadItems();
  }

  async function handleUpdateItem(id, patch) {
    setError('');
    const { error: updateError } = await supabase
      .from('menu_items')
      .update(patch)
      .eq('id', id);

    if (updateError) {
      setError('تعذّر حفظ التعديل.');
      return;
    }

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  async function handleDeleteItem(id) {
    setError('');
    const { error: deleteError } = await supabase
      .from('menu_items')
      .delete()
      .eq('id', id);

    if (deleteError) {
      setError('تعذّر حذف الوجبة.');
      return;
    }

    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return items;

    return items.filter((item) => {
      const nameMatch = String(item.name || '').toLowerCase().includes(query);
      const catMatch = String(item.category || '').toLowerCase().includes(query);
      return nameMatch || catMatch;
    });
  }, [items, searchQuery]);

  return (
    <div className="space-y-6">
      <MenuImporter restaurantId={restaurantId} onImported={() => loadItems()} />

      <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
        <form
          onSubmit={handleAddItem}
          className="h-fit space-y-3 rounded-2xl border border-line bg-white p-4 shadow-sm"
        >
          <h2 className="font-display text-xl font-bold text-ink">
            إضافة وجبة جديدة
          </h2>

          <input
            className={INPUT_CLASS}
            placeholder="اسم الوجبة"
            required
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
          />

          <input
            className={INPUT_CLASS}
            placeholder="التصنيف (مثال: مشويات)"
            value={form.category}
            onChange={(e) => updateField('category', e.target.value)}
          />

          <textarea
            className={INPUT_CLASS}
            placeholder="الوصف"
            rows={2}
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
          />

          <input
            className={INPUT_CLASS}
            placeholder="السعر بالريال"
            type="number"
            min="0"
            step="0.5"
            required
            value={form.price}
            onChange={(e) => updateField('price', e.target.value)}
            dir="ltr"
          />

          <input
            className={INPUT_CLASS}
            placeholder="رابط الصورة (اختياري)"
            type="url"
            value={form.image_url}
            onChange={(e) => updateField('image_url', e.target.value)}
            dir="ltr"
          />

          <MenuOptionsEditor
            options={form.options}
            onChange={(opts) => updateField('options', opts)}
          />

          {error && (
            <p className="rounded-lg bg-danger/10 p-2.5 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-pine py-2.5 text-sm font-bold text-white transition hover:bg-pine-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'جاري الإضافة...' : 'إضافة الوجبة'}
          </button>
        </form>

        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-ink">
              وجبات المنيو ({filteredItems.length}
              {searchQuery.trim() ? ` من ${items.length}` : ''})
            </h2>

            {items.length > 0 && (
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الصنف أو التصنيف..."
                className="w-full rounded-xl border border-line bg-white px-3 py-1.5 text-xs outline-none focus:border-pine sm:w-60"
              />
            )}
          </div>

          {loading && <p className="text-sm text-ink/60">جاري التحميل...</p>}

          {!loading && items.length === 0 && (
            <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-ink/60">
              لا توجد وجبات بعد. يمكنك إضافتها يدويًا أو استيرادها من الأعلى.
            </p>
          )}

          {!loading && items.length > 0 && filteredItems.length === 0 && (
            <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink/60">
              لا توجد أصناف مطابقة لبحثك.
            </p>
          )}

          <ul className="space-y-3">
            {filteredItems.map((item) => (
              <MenuRow
                key={item.id}
                item={item}
                onUpdate={handleUpdateItem}
                onDelete={handleDeleteItem}
              />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
