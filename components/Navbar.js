'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from './AuthProvider';

export default function Navbar() {
  const { user, role, isAnonymous, loading } = useAuth();
  const router = useRouter();
  const isStaff = user && !isAnonymous && (role === 'restaurant' || role === 'admin');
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

        <div className="flex items-center gap-2 text-sm">
          {!loading &&
            (isStaff ? (
              <>
                <span className="hidden max-w-[10rem] truncate text-ink/70 md:inline">{name}</span>
                <button onClick={signOut} className="rounded-full border border-line px-4 py-1.5 hover:bg-white">
                  خروج
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/partner"
                  className="rounded-full border border-pine/30 bg-pine/10 px-3.5 py-1.5 font-bold text-pine hover:bg-pine/20 transition"
                >
                  🤝 انضم كشريك
                </Link>
                <Link
                  href="/login"
                  className="rounded-full bg-pine px-4 py-1.5 font-medium text-white hover:bg-pine-dark transition"
                >
                  دخول المطاعم
                </Link>
              </>
            ))}
        </div>
      </div>
    </header>
  );
}
