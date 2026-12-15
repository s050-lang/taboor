'use client';

import { useState } from 'react';
import { formatPrice } from '@/lib/format';

export default function ItemOptionsModal({ item, onClose, onConfirm }) {
  const [selected, setSelected] = useState([]);

  if (!item) return null;

  const optionsList = Array.isArray(item.options) ? item.options : [];

  function toggleOption(opt) {
    const exists = selected.some((s) => s.label === opt.label);
    if (exists) {
      setSelected(selected.filter((s) => s.label !== opt.label));
    } else {
      setSelected([...selected, opt]);
    }
  }

  const extraPrice = selected.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
  const unitPrice = Number(item.price) + extraPrice;

  function handleConfirm() {
    const optionsText = selected
      .map((o) => (Number(o.price) > 0 ? `${o.label} (+${o.price} ر.س)` : o.label))
      .join('، ');
    onConfirm({
      optionsText,
      extraPrice,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-bold text-ink">{item.name}</h3>
            {item.description && <p className="mt-1 text-xs text-ink/60">{item.description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-bold text-ink/50 hover:text-ink"
          >
            ✕
          </button>
        </div>

        <p className="mt-4 mb-2 text-sm font-bold text-ink">اختر الإضافات أو الخيارات:</p>
        <ul className="space-y-2">
          {optionsList.map((opt, idx) => {
            const checked = selected.some((s) => s.label === opt.label);
            return (
              <li key={idx}>
                <label
                  className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm transition ${
                    checked ? 'border-pine bg-pine/5 font-bold' : 'border-line bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOption(opt)}
                      className="h-4 w-4 accent-pine"
                    />
                    <span>{opt.label}</span>
                  </div>
                  <span className="text-xs text-pine">
                    {Number(opt.price) > 0 ? `+ ${formatPrice(opt.price)}` : 'مجاني'}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-ink/70"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 rounded-xl bg-pine py-2.5 text-sm font-bold text-white hover:bg-pine-dark"
          >
            إضافة للسلة ({formatPrice(unitPrice)})
          </button>
        </div>
      </div>
    </div>
  );
}
