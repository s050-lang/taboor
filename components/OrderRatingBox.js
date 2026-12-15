'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function OrderTableServiceBox({ restaurantId, restaurant, initialTable }) {
  const [table, setTable] = useState(initialTable || '');
  const [editing, setEditing] = useState(!initialTable);
  const [tempTable, setTempTable] = useState(initialTable || '');
  const [customMsg, setCustomMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  const quickServices =
    Array.isArray(restaurant?.service_options) && restaurant.service_options.length > 0
      ? restaurant.service_options
      : ['طلب النادل', 'طلب الفاتورة', 'مناديل'];

  async function sendCall(callType, message = '') {
    if (sending || !table) return;
    setSending(true);
    const { error } = await supabase.from('waiter_requests').insert({
      restaurant_id: restaurantId,
      table_number: String(table),
      call_type: callType,
      message: message.trim() || null,
      status: 'pending',
    });
    setSending(false);
    if (!error) {
      setCustomMsg('');
      setSentSuccess(true);
      setTimeout(() => setSentSuccess(false), 2500);
    }
  }

  return (
    <section className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4" dir="rtl">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-sm font-bold text-ink">
          🛎️ خدمات الطاولة {table && !editing ? `(طاولة ${table})` : ''}
        </h2>
        {table && !editing && (
          <button type="button" onClick={() => { setTempTable(table); setEditing(true); }} className="text-xs font-bold text-pine underline">
            تغيير الطاولة
          </button>
        )}
      </div>

      {editing || !table ? (
        <form onSubmit={(e) => { e.preventDefault(); if (tempTable.trim()) { setTable(tempTable.trim()); setEditing(false); } }} className="flex gap-2">
          <input
            type="text"
            value={tempTable}
            onChange={(e) => setTempTable(e.target.value)}
            placeholder="رقم الطاولة (مثال: 4)"
            className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-base font-bold outline-none focus:border-pine"
          />
          <button type="submit" disabled={!tempTable.trim()} className="shrink-0 rounded-xl bg-pine px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
            تأكيد
          </button>
        </form>
      ) : sentSuccess ? (
        <p className="py-3 text-center text-xs font-bold text-emerald-700">✓ تم إرسال طلبك للنادل بنجاح!</p>
      ) : (
        <>
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {quickServices.map((srv, idx) => (
              <button key={idx} type="button" disabled={sending} onClick={() => sendCall(srv)} className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50">
                {srv}
              </button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (customMsg.trim()) sendCall('طلب مخصص', customMsg); }} className="flex gap-1.5">
            <input type="text" value={customMsg} onChange={(e) => setCustomMsg(e.target.value)} placeholder="أو اكتب طلباً مخصصاً..." className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-base outline-none focus:border-pine" />
            <button type="submit" disabled={sending || !customMsg.trim()} className="shrink-0 rounded-xl bg-pine px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
              إرسال
            </button>
          </form>
        </>
      )}
    </section>
  );
}
