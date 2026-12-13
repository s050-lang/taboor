'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';

// حماية واجهة فقط (تجربة المستخدم). الحماية الحقيقية هي سياسات RLS في قاعدة البيانات.
export default function RoleGuard({ roles, children }) {
  const { user, role, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${pathname}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) {
    return <p className="py-12 text-center text-ink/60">جاري التحقق من الصلاحية...</p>;
  }

  if (!roles.includes(role)) {
    return (
      <div className="py-12 text-center">
        <p className="font-bold">ليس لديك صلاحية للوصول إلى هذه الصفحة.</p>
        <Link href="/" className="mt-3 inline-block text-pine underline">
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  return children;
}
