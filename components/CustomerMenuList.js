'use client';

import { formatPrice } from '@/lib/format';

function ItemVisual({ item, category }) {
  if (item.image_url) {
    return (
      <img
        src={item.image_url}
        alt={item.name}
        loading="lazy"
        className="h-24 w-24 shrink-0 rounded-xl border border-line/60 object-cover"
      />
    );
  }

  const label = (category || item.name || 'صنف').trim();
  const shortBadge = label.length > 10 ? `${label.slice(0, 10)}…` : label;

  return (
    <div
      aria-hidden="true"
      className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-xl border border-line/70 bg-paper px-2 text-center"
    >
      <span className="text-[11px] font-semibold leading-snug text-ink/55">
        {shortBadge}
      </span>
    </div>
  );
}

export default function CustomerMenuList({
  grouped,
  cart,
  closed,
  onAddClick,
  onAddToCart,
}) {
  if (!Array.isArray(grouped) || grouped.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white/70 p-8 text-center">
        <p className="text-sm text-ink/60">لا توجد وجبات متاحة حالياً.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {grouped.map(([category, list]) => (
        <section key={category}>
          <div className="mb-3 flex items-center justify-between border-b border-line/60 pb-2">
            <h2 className="font-display text-xl font-bold text-ink">{category}</h2>
            <span className="text-xs font-medium text-ink/55">
              {list.length} {list.length === 1 ? 'صنف' : 'أصناف'}
            </span>
          </div>

          <ul className="space-y-3">
            {list.map((item) => {
              const inCart = Number(cart?.[item.id]?.qty) || 0;
              const hasOpts = Array.isArray(item.options) && item.options.length > 0;

              return (
                <li
                  key={item.id}
                  className="flex gap-3.5 rounded-2xl border border-line bg-white p-3.5 transition hover:border-pine/50"
                >
                  <ItemVisual item={item} category={category} />

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate font-bold text-ink">{item.name}</h3>
                    </div>

                    {item.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink/65">
                        {item.description}
                      </p>
                    )}

                    {hasOpts && (
                      <span className="mt-1 inline-block text-[11px] font-bold text-pine">
                        + خيارات متاحة
                      </span>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
                      <span className="text-sm font-bold text-pine">
                        {formatPrice(item.price)}
                      </span>

                      {inCart > 0 ? (
                        <div className="flex items-center gap-1 rounded-full border border-line bg-paper/60 px-1">
                          <button
                            type="button"
                            onClick={() => onAddToCart(item.id, 1)}
                            aria-label={`زيادة كمية ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-base font-bold text-ink transition hover:bg-pine-soft hover:text-pine"
                          >
                            +
                          </button>
                          <span className="min-w-[1.5rem] text-center text-xs font-bold text-ink">
                            {inCart}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAddToCart(item.id, -1)}
                            aria-label={`إنقاص كمية ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-base font-bold text-ink transition hover:bg-pine-soft hover:text-pine"
                          >
                            −
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddClick(item)}
                          disabled={closed}
                          className="rounded-full bg-pine px-4 py-1.5 text-xs font-bold text-white transition hover:bg-pine-dark disabled:cursor-not-allowed disabled:opacity-40"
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
