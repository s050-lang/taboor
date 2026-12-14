'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

export default function RestaurantScreenPage() {
  const { restaurantId } = useParams();
  const [restaurantName, setRestaurantName] = useState('');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    if (!restaurantId) return;
    const { data, error } = await supabase.rpc('get_restaurant_screen_orders', {
      p_restaurant_id: restaurantId,
    });

    if (!error && data) {
      setRestaurantName(data.restaurant_name || '');
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    }
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 8000);

    const channel = supabase
      .channel(`screen-${restaurantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => fetchOrders()
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [restaurantId, fetchOrders]);

  const preparingOrders = orders.filter(
    (o) => o.status === 'pending' || o.status === 'preparing'
  );
  const readyOrders = orders.filter((o) => o.status === 'ready_for_pickup');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] text-[#4A3525] text-2xl font-bold">
        جاري تحميل شاشة الطلبات...
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#FAF7F2] text-[#3B2A1E] flex flex-col">
      <header className="bg-[#4A3525] text-[#FAF7F2] px-8 py-5 flex items-center justify-between shadow-md">
        <div>
          <span className="text-sm opacity-80 block">شاشة متابعة الطلبات</span>
          <h1 className="text-3xl md:text-4xl font-extrabold">
            {restaurantName || 'المطعم'}
          </h1>
        </div>
        <div className="text-left">
          <span className="text-2xl font-black tracking-wide">طابور | TABOOR</span>
          <p className="text-xs opacity-80">تحديث مباشر تلقائي</p>
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 p-6 md:p-10">
        {/* عمود قيد التحضير */}
        <section className="bg-white rounded-3xl border-2 border-[#E6DCD0] shadow-sm flex flex-col overflow-hidden">
          <div className="bg-[#EFE7DC] py-5 px-6 text-center border-b border-[#E6DCD0]">
            <h2 className="text-2xl md:text-3xl font-extrabold text-[#5C4033]">
              ⏳ قيد التحضير
            </h2>
          </div>
          <div className="p-6 grid grid-cols-2 sm:grid-cols-3 gap-4 content-start flex-1">
            {preparingOrders.length === 0 ? (
              <p className="col-span-full text-center text-gray-400 text-xl mt-12">
                لا توجد طلبات قيد التحضير حالياً
              </p>
            ) : (
              preparingOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-[#FAF7F2] border-2 border-[#D8CBB8] rounded-2xl py-6 px-4 text-center shadow-sm"
                >
                  <span className="block text-4xl md:text-5xl font-black text-[#4A3525]">
                    #{order.order_number}
                  </span>
                  {order.customer_name && (
                    <span className="block text-sm text-[#7A6352] mt-2 truncate">
                      {order.customer_name}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* عمود جاهز للاستلام */}
        <section className="bg-white rounded-3xl border-2 border-emerald-500 shadow-md flex flex-col overflow-hidden">
          <div className="bg-emerald-600 text-white py-5 px-6 text-center">
            <h2 className="text-2xl md:text-3xl font-extrabold">
              ✅ جاهز للاستلام
            </h2>
          </div>
          <div className="p-6 grid grid-cols-2 sm:grid-cols-3 gap-4 content-start flex-1">
            {readyOrders.length === 0 ? (
              <p className="col-span-full text-center text-gray-400 text-xl mt-12">
                لا توجد طلبات جاهزة للاستلام حالياً
              </p>
            ) : (
              readyOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl py-6 px-4 text-center shadow-sm animate-pulse"
                >
                  <span className="block text-4xl md:text-5xl font-black text-emerald-700">
                    #{order.order_number}
                  </span>
                  {order.customer_name && (
                    <span className="block text-sm font-bold text-emerald-800 mt-2 truncate">
                      {order.customer_name}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
