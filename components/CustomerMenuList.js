'use client';

import { formatPrice } from '@/lib/format';

export default function CustomerMenuList({ grouped, cart, closed, onAddClick, onAddToCart }) {
  if (grouped.length === 0) {
    return <p className="text-ink/60">لا توجد وجبات متاحة حالياً.</p>;
  }

  return (
    <div className="space-y-8">
      {grouped.map(([category, list]) => (
        <section key={category}>
          <h2 className="mb-3 font-display text-xl font-bold">{category}</h2>
          <ul className="space-y-3">
            {list.map((item) => {
              const inCart = cart[item.id]?.qty || 0;
              const hasOpts = Array.isArray(item.options) && item.options.length > 0;
              return (
                <li key={item.id} className="flex gap-3 rounded-2xl border border-line bg-white p-3">
                  {item.image_url && (
                    <img src={item.image_url} alt={item.name} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <h3 className="font-bold">{item.name}</h3>
                    {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-ink/60">{item.description}</p>}
                    {hasOpts && <span className="mt-1 text-[11px] font-bold text-pine">+ خيارات متاحة</span>}
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <span className="font-bold text-pine">{formatPrice(item.price)}</span>
                      {inCart > 0 ? (
                        <div className="flex items-center gap-1 rounded-full border border-line bg-white">
                          <button type="button" onClick={() => onAddToCart(item.id, 1)} className="h-8 w-8 rounded-full text-lg hover:bg-pine-soft">+</button>
                          <span className="min-w-[1.5rem] text-center text-sm font-bold">{inCart}</span>
                          <button type="button" onClick={() => onAddToCart(item.id, -1)} className="h-8 w-8 rounded-full text-lg hover:bg-pine-soft">−</button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddClick(item)}
                          disabled={closed}
                          className="rounded-full bg-pine px-4 py-1.5 text-sm font-medium text-white hover:bg-pine-dark disabled:opacity-40"
                        >
                          إضافة
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
