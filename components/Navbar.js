'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from './AuthProvider';
import TableServiceBar from './TableServiceBar';

function TaboorLogo() {
  return (
    <svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="currentColor" className="text-pine" />
      <rect x="9" y="11" width="14" height="3.2" rx="1.6" fill="#FAF7F2" opacity="0.9" />
      <rect x="9" y="18.4" width="10" height="3.2" rx="1.6" fill="#FAF7F2" opacity="0.7" />
      <rect x="9" y="25.8" width="14" height="3.2" rx="1.6" fill="#FAF7F2" opacity="0.9" />
      <path d="M23.5 20.5L26.8 23.8L32.5 16.5" stroke="#F4C462" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Navbar() {
  const { user, role, isAnonymous, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isStaff = user && !isAnonymous && (role === 'restaurant' || role === 'admin');
  const name = user?.user_metadata?.full_name || user?.email;

  const match = pathname?.match(/^\/restaurant\/([^/]+)/);
  const currentRestaurantId = match ? match[1] : null;
  const [urlTable, setUrlTable] = useState('');
  const [activeRestaurant, setActiveRestaurant] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!currentRestaurantId) {
      setActiveRestaurant(null);
      setUrlTable('');
      return;
    }
    const params = new URLSearchParams(window.location.search);
    setUrlTable(params.get('table') || '');

    supabase
      .from('restaurants')
      .select('id, name, service_options')
      .eq('id', currentRestaurantId)
      .maybeSingle()
      .then(({ data }) => setActiveRestaurant(data || null));
  }, [currentRestaurantId]);

  async function signOut() {
    setDrawerOpen(false);
    await supabase.auth.signOut();
    router.push('/');
  }

  const linkClass = 'whitespace-nowrap rounded-full bg-saffron-soft px-3 py-1.5 font-medium text-ink hover:bg-saffron/40';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3 sm:px-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="فتح القائمة الجانبية"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-lg text-ink transition hover:border-pine"
            >
              ☰
            </button>

            <Link href="/" className="group flex items-center gap-2.5 whitespace-nowrap">
              <TaboorLogo />
              <div className="flex flex-col leading-none">
                <span className="font-display text-xl font-extrabold tracking-tight text-pine sm:text-2xl">طابور</span>
                <span className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-ink/55">TABOOR</span>
              </div>
            </Link>

            {role === 'restaurant' && (
              <Link href="/restaurant-dashboard" className={`${linkClass} text-xs sm:text-sm`}>
                لوحة التحكم
              </Link>
            )}
            {role === 'admin' && (
              <Link href="/admin" className={`${linkClass} text-xs sm:text-sm`}>
                إدارة المنصة
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs sm:gap-2 sm:text-sm">
            {activeRestaurant && <TableServiceBar restaurant={activeRestaurant} initialTable={urlTable} />}

            {!loading && isStaff && (
              <>
                <span className="hidden max-w-[10rem] truncate text-ink/70 md:inline">{name}</span>
                <button
                  type="button"
                  onClick={signOut}
                  className="whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-1.5 font-medium hover:bg-neutral-50"
                >
                  خروج
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* القائمة الجانبية الموحدة */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/35"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col justify-between bg-white p-5 shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div className="flex items-center gap-2.5">
                  <TaboorLogo />
                  <div>
                    <p className="font-display text-base font-bold text-pine">طابور</p>
                    <p className="text-[11px] text-ink/60">اطلب واستلم من الفرع</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="إغلاق القائمة الجانبية"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-sm text-ink/70 hover:text-ink"
                >
                  ✕
                </button>
              </div>

              <nav className="mt-5 space-y-1.5 text-sm font-medium">
                <Link
                  href="/"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-xl bg-pine-soft px-3 py-2.5 text-pine"
                >
                  <span>🍽️</span>
                  <span>تصفح المطاعم</span>
                </Link>
                <Link
                  href="/orders"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-ink/80 transition hover:bg-neutral-50 hover:text-ink"
                >
                  <span>🧾</span>
                  <span>طلباتي</span>
                </Link>
                {role === 'restaurant' && (
                  <Link
                    href="/restaurant-dashboard"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-ink/80 transition hover:bg-neutral-50 hover:text-ink"
                  >
                    <span>📊</span>
                    <span>لوحة التحكم</span>
                  </Link>
                )}
                {role === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-ink/80 transition hover:bg-neutral-50 hover:text-ink"
                  >
                    <span>⚙️</span>
                    <span>إدارة المنصة</span>
                  </Link>
                )}
              </nav>

              {!loading && !isStaff && (
                <div className="mt-6 border-t border-line pt-5">
                  <p className="mb-2 px-3 text-[11px] font-semibold text-ink/50">
                    للمطاعم والشركاء
                  </p>
                  <div className="space-y-1.5 text-sm">
                    <Link
                      href="/partner"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2.5 font-semibold text-pine transition hover:bg-pine-soft/60"
                    >
                      <span>انضم كشريك</span>
                      <span className="text-xs">←</span>
                    </Link>
                    <Link
                      href="/login"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2.5 text-ink/80 transition hover:bg-neutral-50 hover:text-ink"
                    >
                      <span>دخول الشركاء</span>
                      <span className="text-xs text-ink/40">←</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-line pt-4 text-[11px] text-ink/50">
              {isStaff && name ? `مسجل الدخول: ${name}` : 'طابور TABOOR — استلام سريع بدون انتظار'}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
