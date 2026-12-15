'use client';

import { useState } from 'react';

export default function MenuOptionsEditor({ options = [], onChange }) {
  const [label, setLabel] = useState('');
  const [extraPrice, setExtraPrice] = useState('0');

  function addOption(e) {
    e.preventDefault();
    const clean = label.trim();
    if (!clean) return;
    const next = [...options, { label: clean, price: Number(extraPrice) || 0 }];
    onChange(next);
    setLabel('');
    setExtraPrice('0');
  }

  function removeOption(idx) {
    onChange(options.filter((_, i) => i !== idx));
  }

  return (
    <div className="rounded-xl border border-line bg-cream/30 p-3">
      <p className="mb-2 text-xs font-bold text-ink/80">خيارات وإضافات الوجبة (اختياري):</p>

      {options.length > 0 && (
        <ul className="mb-2.5 flex flex-wrap gap-1.5">
          {options.map((opt, idx) => (
            <li
              key={idx}
              className="flex items-center gap-1.5 rounded-full border border-pine/30 bg-white px-2.5 py-1 text-xs"
            >
              <span className="font-bold text-ink">{opt.label}</span>
              {Number(opt.price) > 0 && <span className="text-pine">(+{opt.price} ر.س)</span>}
              <button
                type="button"
                onClick={() => removeOption(idx)}
                className="ms-1 font-bold text-danger hover:opacity-75"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="اسم الخيار (مثال: حراق، كبير، إكسترا جبن)"
          className="min-w-[160px] flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs outline-none focus:border-pine"
        />
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-ink/60">+</span>
          <input
            type="number"
            min="0"
            step="0.5"
            value={extraPrice}
            onChange={(e) => setExtraPrice(e.target.value)}
            placeholder="0"
            className="w-16 rounded-lg border border-line bg-white px-2 py-1.5 text-center text-xs outline-none focus:border-pine"
            dir="ltr"
          />
          <span className="text-[11px] text-ink/60">ر.س</span>
        </div>
        <button
          type="button"
          onClick={addOption}
          className="rounded-lg bg-pine/15 px-3 py-1.5 text-xs font-bold text-pine hover:bg-pine/25"
        >
          + إضافة خيار
        </button>
      </div>
    </div>
  );
}
