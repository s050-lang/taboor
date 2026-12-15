'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function ServiceOptionsManager({ restaurant, onUpdate }) {
  const [options, setOptions] = useState(
    Array.isArray(restaurant?.service_options) ? restaurant.service_options : []
  );
  const [newOption, setNewOption] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const saveOptions = async (updatedList) => {
    setSaving(true);
    const { error } = await supabase
      .from('restaurants')
      .update({ service_options: updatedList })
      .eq('id', restaurant.id);

    setSaving(false);
    if (!error) {
      setOptions(updatedList);
      if (onUpdate) onUpdate({ ...restaurant, service_options: updatedList });
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2000);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    const trimmed = newOption.trim();
    if (!trimmed || options.includes(trimmed)) return;
    setNewOption('');
    saveOptions([...options, trimmed]);
  };

  const handleDelete = (itemToRemove) => {
    saveOptions(options.filter((item) => item !== itemToRemove));
  };

  return (
    <div className="bg-white rounded-2xl border border-line p-5 shadow-sm" dir="rtl">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl">
            🔔
          </div>
          <div>
            <h3 className="font-bold text-ink text-base">خدمات الطاولة السريعة</h3>
            <p className="text-xs text-ink/60">الأزرار الجاهزة التي تظهر للعميل عند مسح باركود الطاولة</p>
          </div>
        </div>
        {savedMsg && (
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
            ✓ تم الحفظ
          </span>
        )}
      </div>

      <form onSubmit={handleAdd} className="flex gap-2 mb-4">
        <input
          type="text"
          value={newOption}
          onChange={(e) => setNewOption(e.target.value)}
          placeholder="مثال: ماء بارد، صحون إضافية، طلب الفاتورة..."
          className="flex-1 px-3.5 py-2 text-sm border border-line rounded-xl focus:outline-none focus:border-pine"
        />
        <button
          type="submit"
          disabled={saving || !newOption.trim()}
          className="px-4 py-2 bg-pine text-white text-sm font-bold rounded-xl hover:opacity-90 disabled:opacity-50"
        >
          + إضافة
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {options.length === 0 ? (
          <p className="text-xs text-ink/50 py-2">لا توجد خدمات مضافة حالياً.</p>
        ) : (
          options.map((opt, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 bg-cream/60 border border-line px-3 py-1.5 rounded-xl text-sm font-medium text-ink"
            >
              <span>{opt}</span>
              <button
                type="button"
                onClick={() => handleDelete(opt)}
                disabled={saving}
                className="text-ink/40 hover:text-danger font-bold px-1 transition-colors"
                title="حذف"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
