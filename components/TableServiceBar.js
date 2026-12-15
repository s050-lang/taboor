'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function TableServiceBar({ restaurant, initialTable, onTableChange }) {
  const [table, setTable] = useState(initialTable || '');
  const [editingTable, setEditingTable] = useState(!initialTable);
  const [tempTable, setTempTable] = useState(initialTable || '');
  const [isOpen, setIsOpen] = useState(false);
  const [customMsg, setCustomMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    if (initialTable) {
      setTable(initialTable);
      setTempTable(initialTable);
      setEditingTable(false);
    }
  }, [initialTable]);

  if (!restaurant?.id) return null;

  const quickServices =
    Array.isArray(restaurant?.service_options) && restaurant.service_options.length > 0
      ? restaurant.service_options
      : ['طلب النادل', 'طلب الفاتورة', 'مناديل'];

  const confirmTable = (e) => {
    e.preventDefault();
    const cleaned = tempTable.trim();
    if (!cleaned) return;
    setTable(cleaned);
    setEditingTable(false);
    onTableChange?.(cleaned);
  };

  const sendCall = async (callType, message = '') => {
    if (sending || !table) return;
    setSending(true);
    setErrMsg('');

    const { error } = await supabase.rpc('send_waiter_call', {
      p_restaurant_id: restaurant.id,
      p_table_number: String(table),
      p_call_type: callType,
      p_message: message.trim() || null,
    });

    setSending(false);
    if (error) {
      setErrMsg(`تعذّر الإرسال: ${error.message}`);
    } else {
      setCustomMsg('');
      setSentSuccess(true);
      setTimeout(() => {
        setSentSuccess(false);
        setIsOpen(false);
      }, 1800);
    }
  };

  return (
    <div className="relative" dir="rtl">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="whitespace-nowrap rounded-full bg-amber-500 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-amber-600 transition"
      >
        🛎️ {table ? `طاولة (${table})` : 'خدمة الطاولة'}
      </button>

      {isOpen && (
        <div className="fixed inset-x-3 top-16 mx-auto max-w-sm sm:absolute sm:inset-x-auto sm:left-0 sm:top-11 sm:w-80 z-50 rounded-2xl border border-line bg-white p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-ink">
                🛎️ {table && !editingTable ? `طاولة رقم ${table}` : 'تحديد رقم الطاولة'}
              </span>
              {table && !editingTable && (
                <button type="button" onClick={() => { setTempTable(table); setEditingTable(true); }} className="text-[11px] font-bold text-pine underline">
                  تغيير
                </button>
              )}
            </div>
            <button type="button" onClick={() => setIsOpen(false)} className="text-lg font-bold leading-none text-ink/50 hover:text-ink">×</button>
          </div>

          {editingTable || !table ? (
            <form onSubmit={confirmTable} className="space-y-2.5">
              <p className="text-xs text-ink/70">أدخل رقم طاولتك لطلب الخدمة مباشرة:</p>
              <div className="flex gap-2">
                <input type="text" value={tempTable} onChange={(e) => setTempTable(e.target.value)} placeholder="مثال: 5 أو A2" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-base font-bold focus:border-pine focus:outline-none" autoFocus />
                <button type="submit" disabled={!tempTable.trim()} className="shrink-0 rounded-xl bg-pine px-4 py-2 text-xs font-bold text-white disabled:opacity-50">تأكيد</button>
              </div>
            </form>
          ) : sentSuccess ? (
            <div className="py-5 text-center text-emerald-600">
              <div className="mb-1 text-2xl">✓</div>
              <p className="text-sm font-bold">تم إرسال طلبك بنجاح!</p>
            </div>
          ) : (
            <>
              <p className="mb-2 text-xs text-ink/60">اختر خدمة سريعة:</p>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {quickServices.map((service, idx) => (
                  <button key={idx} type="button" disabled={sending} onClick={() => sendCall(service)} className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50">
                    {service}
                  </button>
                ))}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); if (customMsg.trim()) sendCall('طلب مخصص', customMsg); }} className="flex gap-1.5 border-t border-line pt-2">
                <input type="text" value={customMsg} onChange={(e) => setCustomMsg(e.target.value)} placeholder="أو اكتب طلباً مخصصاً..." className="min-w-0 flex-1 rounded-xl border border-line px-3 py-1.5 text-base focus:border-pine focus:outline-none" />
                <button type="submit" disabled={sending || !customMsg.trim()} className="shrink-0 rounded-xl bg-pine px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">إرسال</button>
              </form>
              {errMsg && <p className="mt-2 text-xs text-danger">{errMsg}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
