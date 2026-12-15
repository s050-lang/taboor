'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from './AuthProvider';
import TableServiceBar from './TableServiceBar';

function TaboorLogo() {
  return (
    <svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://w3.org" className="shrink-0" aria-hidden="true">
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
    await supabase.auth.signOut();
    router.push('/');
  }

  const linkClass = 'whitespace-nowrap rounded-full bg-saffron-soft px-3 py-1.5 font-medium text-ink hover:bg-saffron/40';

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3 sm:px-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/" className="group flex items-center gap-2.5 whitespace-nowrap">
            <TaboorLogo />
            <div className="flex flex-col leading-none">
              <span className="font-display text-xl sm:text-2xl font-extrabold text-pine tracking-tight">طابور</span>
              <span className="text-[10px] font-bold tracking-[0.2em] text-ink/55 uppercase mt-0.5">TABOOR</span>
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

        <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm">
          {activeRestaurant && <TableServiceBar restaurant={activeRestaurant} initialTable={urlTable} />}

          {!loading &&
            (isStaff ? (
              <>
                <span className="hidden max-w-[10rem] truncate text-ink/70 md:inline">{name}</span>
                <button onClick={signOut} className="whitespace-nowrap rounded-full border border-line px-3.5 py-1.5 font-medium hover:bg-white">
                  خروج
                </button>
              </>
            ) : (
              <>
                <Link href="/partner" className="whitespace-nowrap rounded-full border border-pine/35 bg-pine/10 px-3 py-1.5 font-bold text-pine hover:bg-pine/20 transition">
                  انضم كشريك
                </Link>
                <Link href="/login" className="whitespace-nowrap rounded-full bg-pine px-3.5 py-1.5 font-bold text-white hover:bg-pine-dark transition">
                  دخول الشركاء
                </Link>
              </>
            ))}
        </div>
      </div>
    </header>
  );
}
