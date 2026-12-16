'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';

const DEFAULT_CATEGORIES = [
  { key: 'all', label: 'الكل', icon: '✨' },
  { key: 'broasted', label: 'بروستد', icon: '🍗' },
  { key: 'shawarma', label: 'شاورما', icon: '🌯' },
  { key: 'coffee', label: 'قهوة', icon: '☕' },
  { key: 'breakfast', label: 'فطور', icon: '🍳' },
];

function detectCategoryKey(restaurant) {
  const raw = `${restaurant.category || ''} ${restaurant.type || ''} ${restaurant.name || ''}`.toLowerCase();
  if (raw.includes('broast') || raw.includes('بروست') || raw.includes('دجاج')) return 'broasted';
  if (raw.includes('shawarma') || raw.includes('شاورما') || raw.includes('مشاو')) return 'shawarma';
  if (raw.includes('coffee') || raw.includes('cafe') || raw.includes('قهو') || raw.includes('كاف')) return 'coffee';
  if (raw.includes('breakfast') || raw.includes('فطور') || raw.includes('فول') || raw.includes('تميس')) return 'breakfast';
  return 'all';
}

export default function HomePage() {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [menuOpen, setMenuOpen] = useState(false);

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

  const filteredRestaurants = useMemo(() => {
    if (selectedCategory === 'all') return restaurants;
    return restaurants.filter((r) => detectCategoryKey(r) === selectedCategory);
  }, [restaurants, selectedCategory]);

  return (
    <div className="flex min-h-[75vh] flex-col justify-between">
      <div>
        {/* شريط علوي بسيط مع زر القائمة الجانبية */}
        <div className="mb-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="فتح القائمة الجانبية"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-lg text-ink transition hover:border-pine"
          >
            ☰
          </button>

          <Link
            href="/orders"
            className="rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-pine"
          >
            طلباتي
          </Link>
        </div>

        {/* القائمة الجانبية */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/35"
              onClick={() => setMenuOpen(false)}
            />
            <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col justify-between bg-white p-5 shadow-xl">
              <div>
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div>
                    <p className="font-display text-lg font-bold text-pine">طابور</p>
                    <p className="text-xs text-ink/60">اطلب واستلم من الفرع</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="إغلاق القائمة الجانبية"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-sm text-ink/70 hover:text-ink"
                  >
                    ✕
                  </button>
                </div>

                <nav className="mt-5 space-y-1.5 text-sm font-medium">
                  <Link
                    href="/"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl bg-pine-soft px-3 py-2.5 text-pine"
                  >
                    <span>🍽️</span>
                    <span>تصفح المطاعم</span>
                  </Link>

                  <Link
                    href="/orders"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-ink/80 transition hover:bg-neutral-50 hover:text-ink"
                  >
                    <span>🧾</span>
                    <span>طلباتي</span>
                  </Link>
                </nav>

                <div className="mt-6 border-t border-line pt-5">
                  <p className="mb-2 px-3 text-[11px] font-semibold text-ink/50">
                    للمطاعم والشركاء
                  </p>
                  <div className="space-y-1.5 text-sm">
                    <Link
                      href="/login?next=/restaurant-dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2.5 text-ink/80 transition hover:bg-neutral-50 hover:text-ink"
                    >
                      <span>دخول الشركاء</span>
                      <span className="text-xs text-ink/40">←</span>
                    </Link>
                    <Link
                      href="/partner"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2.5 font-semibold text-pine transition hover:bg-pine-soft/60"
                    >
                      <span>انضم كشريك</span>
                      <span className="text-xs">←</span>
                    </Link>
                  </div>
                </div>
              </div>

              <p className="border-t border-line pt-4 text-[11px] text-ink/50">
                طابور TABOOR — استلام سريع بدون انتظار
              </p>
            </aside>
          </div>
        )}

        {/* العنوان الرئيسي */}
        <section className="mb-6">
          <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
            اطلب الآن بكل سهولة من القائمة
          </h1>
          <p className="mt-2 text-ink/70">وقتك ثمين.. لحظات وطلبك جاهز!</p>
        </section>

        {/* شريط الأيقونات الدائرية الأنيقة */}
        <section aria-label="تصنيفات سريعة" className="mb-7">
          <div className="flex items-start gap-4 overflow-x-auto pb-2">
            {DEFAULT_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setSelectedCategory(cat.key)}
                  className="group flex shrink-0 flex-col items-center gap-1.5"
                >
                  <span
                    className={`flex h-14 w-14 items-center justify-center rounded-full border text-xl transition ${
                      isSelected
                        ? 'border-pine bg-pine-soft text-pine ring-2 ring-pine/20'
                        : 'border-line bg-white text-ink group-hover:border-pine'
                    }`}
                  >
                    {cat.icon}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      isSelected ? 'text-pine' : 'text-ink/70 group-hover:text-ink'
                    }`}
                  >
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {loading && <p className="py-12 text-center text-ink/60">جاري التحميل...</p>}
        {error && <p className="rounded-lg bg-danger/10 p-4 text-danger">{error}</p>}

        {!loading && !error && filteredRestaurants.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-white/60 p-8 text-center">
            <p className="text-ink/60">لا توجد مطاعم أو كافيهات متاحة في هذا التصنيف حالياً.</p>
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className="mt-3 rounded-full border border-line bg-white px-4 py-1.5 text-xs font-semibold text-ink hover:border-pine"
              >
                عرض جميع المطاعم
              </button>
            )}
          </div>
        )}

        {/* بطاقات المطاعم الموحدة بدون عرض رابط الخرائط */}
        <ul className="grid gap-4 sm:grid-cols-2">
          {filteredRestaurants.map((r) => (
            <li key={r.id}>
              <Link
                href={`/restaurant/${r.id}`}
                className={`flex min-h-[124px] items-center gap-4 rounded-2xl border border-line bg-white p-4 transition hover:border-pine ${
                  r.is_open ? '' : 'opacity-70'
                }`}
              >
                {r.logo_url ? (
                  <img
                    src={r.logo_url}
                    alt={r.name}
                    className="h-20 w-20 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-pine-soft font-display text-3xl text-pine">
                    {r.name?.slice(0, 1) || 'ط'}
                  </div>
                )}

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold">{r.name}</h2>
                      <p className="truncate text-xs text-ink/60">
                        {r.branch_name ? `فرع ${r.branch_name}` : r.city || 'الطائف'}
                      </p>
                    </div>

                    {/* حالة تجريبية حالياً — تُربط لاحقاً بساعات العمل */}
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        r.is_open ? 'bg-pine-soft text-pine' : 'bg-line text-ink/60'
                      }`}
                    >
                      {r.is_open ? 'مفتوح' : 'مغلق'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 text-xs text-ink/60">
                    <span className="truncate">
                      {r.branch_name && r.city ? r.city : ''}
                    </span>
                    <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-bold text-amber-900">
                      ⏱️ وقت التحضير تقريبا ~{Number(r.prep_time_minutes) || 15} د
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* الفوتر السفلي مع روابط الشركاء */}
      <footer className="mt-12 border-t border-line pt-6 pb-4 text-xs text-ink/60">
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="font-medium text-ink/75">طابور TABOOR — اطلب واستلم من الفرع</p>
          <div className="flex items-center gap-4">
            <Link
              href="/login?next=/restaurant-dashboard"
              className="transition hover:text-ink"
            >
              دخول الشركاء
            </Link>
            <span className="text-line">|</span>
            <Link
              href="/partner"
              className="font-semibold text-pine hover:underline"
            >
              انضم كشريك
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
