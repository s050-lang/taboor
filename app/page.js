'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function HomePage() {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('restaurants')
      .select('*')
      .eq('is_active', true)
      .order('is_open', { ascending: false })
      .order('name')
      .then(({ data, error }) => {
        if (error) setError('تعذّر تحميل القائمة، حاول مرة أخرى.');
        else setRestaurants(data || []);
        setLoading(false);
      });
  }, []);

  return (
    <div>
      <section className="mb-8">
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
          اطلب الآن بكل سهولة من القائمة
        </h1>
        <p className="mt-2 text-ink/70">وقتك ثمين.. لحظات وطلبك جاهز!</p>
      </section>

      {loading && <p className="py-12 text-center text-ink/60">جاري التحميل...</p>}
      {error && <p className="rounded-lg bg-danger/10 p-4 text-danger">{error}</p>}
      {!loading && !error && restaurants.length === 0 && (
        <p className="rounded-lg border border-dashed border-line p-8 text-center text-ink/60">
          لا توجد مطاعم أو كافيهات متاحة حالياً.
        </p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {restaurants.map((r) => (
          <li key={r.id}>
            <Link
              href={`/restaurant/${r.id}`}
              className={`flex gap-4 rounded-2xl border border-line bg-white p-4 transition hover:border-pine ${
                r.is_open ? '' : 'opacity-70'
              }`}
            >
              {r.logo_url ? (
                <img src={r.logo_url} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-pine-soft font-display text-3xl text-pine">
                  {r.name.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="truncate text-lg font-bold">{r.name}</h2>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${r.is_open ? 'bg-pine-soft text-pine' : 'bg-line text-ink/60'}`}>
                    {r.is_open ? 'مفتوح' : 'مغلق'}
                  </span>
                </div>
                {r.branch_name && <p className="text-sm text-ink/70">فرع {r.branch_name}</p>}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink/60">
                  <span className="truncate">{[r.address, r.city].filter(Boolean).join('، ') || 'غير محدد'}</span>
                  <span className="shrink-0 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-bold text-amber-900">
                    ⏱️ التجهيز ~{Number(r.prep_time_minutes) || 15} د
                  </span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
