'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSavedOrders } from '@/lib/guest';
import { STATUS_LABELS } from '@/lib/format';
import { useAuth } from './AuthProvider';

const ACTIVE = ['pending', 'preparing', 'ready_for_pickup'];

// زر عائم يظهر في الرئيسية وصفحة المطعم فقط، ويرجّع الزبون لمتابعة طلبه
export default function ActiveOrdersButton() {
  const pathname = usePathname();
  const { user } = useAuth();
  const userId = user?.id;
  const [active, setActive] = useState([]);
  const visiblePage = pathname === '/' || pathname.startsWith('/restaurant/');

  const load = useCallback(async () => {
    const ids = getSavedOrders().map((o) => o.id);
    if (!userId || ids.length === 0) {
      setActive([]);
      return;
    }
    const { data } = await supabase
      .from('orders')
      .select('id, order_number, status')
      .in('id', ids)
      .in('status', ACTIVE)
      .order('created_at', { ascending: false });
    setActive(data || []);
  }, [userId]);

  useEffect(() => {
    if (!visiblePage || !userId) return;
    load();
    window.addEventListener('focus', load);
    const channel = supabase
      .channel(`active-orders-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `customer_id=eq.${userId}` }, () => load())
      .subscribe();
    return () => {
      window.removeEventListener('focus', load);
      supabase.removeChannel(channel);
    };
  }, [visiblePage, userId, pathname, load]);

  if (!visiblePage || active.length === 0) return null;

  const single = active.length === 1 ? active[0] : null;

  return (
    <Link
      href={single ? `/order/${single.id}` : '/orders'}
      className="fixed bottom-20 start-4 z-20 flex items-center gap-3 rounded-full bg-pine px-5 py-3 text-white shadow-lg hover:bg-pine-dark lg:bottom-6"
    >
      <span className={`h-2.5 w-2.5 rounded-full bg-saffron ${single?.status === 'ready_for_pickup' ? 'animate-pulse' : ''}`} />
      <span className="text-start leading-tight">
        <span className="block font-bold">طلباتي الحالية</span>
        <span className="block text-xs text-white/85">
          {single ? STATUS_LABELS[single.status] : `${active.length} طلبات جارية`}
        </span>
      </span>
    </Link>
  );
}
