'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from './AuthProvider';

export default function Navbar() {
  const { user, role, loading } = useAuth();
  const router = useRouter();
  const name = user?.user_metadata?.full_name || user?.email;

  async function signOut() {
    await supabase.auth.signOut();
    router.push('/');
  }

  const linkClass = 'rounded-full bg-saffron-soft px-3 py-1.5 font-medium text-ink hover:bg-saffron/40';

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-display text-2xl font-bold text-pine">
            طابور | TABOOR
          </Link>
          {role === 'customer' && (
            <Link href="/orders" className={`${linkClass} text-sm`}>
              طلباتي
            </Link>
          )}
          {role === 'restaurant' && (
            <Link href="/restaurant-dashboard" className={`${linkClass} text-sm`}>
              لوحة المطعم
            </Link>
          )}
          {role === 'admin' && (
            <Link href="/admin" className={`${linkClass} text-sm`}>
              لوحة الإدارة
            </Link>
          )}
        </div>

        <div className="flex items-center gap-3 text-sm">
          {!loading &&
            (user ? (
              <>
                <span className="hidden max-w-[10rem] truncate text-ink/70 md:inline">{name}</span>
                <button onClick={signOut} className="rounded-full border border-line px-4 py-1.5 hover:bg-white">
                  خروج
                </button>
              </>
            ) : (
              <Link href="/login" className="rounded-full bg-pine px-4 py-1.5 font-medium text-white hover:bg-pine-dark">
                تسجيل الدخول
              </Link>
            ))}
        </div>
      </div>
    </header>
  );
}
