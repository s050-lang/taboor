'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { BellRing, Plus, Trash2, Check } from 'lucide-react';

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
    <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm" dir="rtl">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-base">خدمات الطاولة السريعة</h3>
            <p className="text-xs text-gray-500">الأزرار الجاهزة التي تظهر للعميل عند مسح باركود الطاولة</p>
          </div>
        </div>
        {savedMsg && (
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
            <Check className="w-3.5 h-3.5" /> تم الحفظ
          </span>
        )}
      </div>

      <form onSubmit={handleAdd} className="flex gap-2 mb-4">
        <input
          type="text"
          value={newOption}
          onChange={(e) => setNewOption(e.target.value)}
          placeholder="مثال: ماء بارد، صحون إضافية، طلب الفاتورة..."
          className="flex-1 px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-amber-500"
        />
        <button
          type="submit"
          disabled={saving || !newOption.trim()}
          className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 disabled:opacity-50 flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> إضافة
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {options.length === 0 ? (
          <p className="text-xs text-gray-400 py-2">لا توجد خدمات مضافة حالياً.</p>
        ) : (
          options.map((opt, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl text-sm text-gray-700"
            >
              <span>{opt}</span>
              <button
                type="button"
                onClick={() => handleDelete(opt)}
                disabled={saving}
                className="text-gray-400 hover:text-red-500 transition-colors"
                title="حذف"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
