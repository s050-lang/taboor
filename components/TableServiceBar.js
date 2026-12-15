'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function TableServiceBar({ restaurant, tableNumber }) {
  const [isOpen, setIsOpen] = useState(false);
  const [customMsg, setCustomMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  if (!tableNumber) return null;

  const quickServices =
    Array.isArray(restaurant?.service_options) && restaurant.service_options.length > 0
      ? restaurant.service_options
      : ['طلب النادل', 'طلب الفاتورة'];

  const sendCall = async (callType, message = '') => {
    if (sending) return;
    setSending(true);

    const { error } = await supabase.from('waiter_requests').insert({
      restaurant_id: restaurant.id,
      table_number: String(tableNumber),
      call_type: callType,
      message: message.trim() || null,
      status: 'pending',
    });

    setSending(false);
    if (!error) {
      setCustomMsg('');
      setSentSuccess(true);
      setTimeout(() => {
        setSentSuccess(false);
        setIsOpen(false);
      }, 2000);
    }
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (!customMsg.trim()) return;
    sendCall('طلب مخصص', customMsg);
  };

  return (
    <div className="fixed bottom-20 left-4 z-40" dir="rtl">
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold px-4 py-3 rounded-full shadow-lg transition-transform active:scale-95"
        >
          <span className="text-base">🔔</span>
          <span className="text-sm">خدمة الطاولة ({tableNumber})</span>
        </button>
      ) : (
        <div className="w-80 bg-white rounded-2xl shadow-2xl border border-line p-4">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-line">
            <span className="font-bold text-sm text-ink">🔔 طاولة رقم {tableNumber}</span>
            <button onClick={() => setIsOpen(false)} className="text-ink/50 hover:text-ink font-bold text-lg leading-none">
              ×
            </button>
          </div>

          {sentSuccess ? (
            <div className="py-6 text-center text-emerald-600">
              <div className="text-2xl mb-1">✓</div>
              <p className="text-sm font-bold">تم إرسال طلبك للنادل بنجاح!</p>
            </div>
          ) : (
            <>
              <p className="text-xs text-ink/60 mb-2">اختر خدمة سريعة:</p>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {quickServices.map((service, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={sending}
                    onClick={() => sendCall(service)}
                    className="px-3 py-1.5 text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors disabled:opacity-50"
                  >
                    {service}
                  </button>
                ))}
              </div>

              <form onSubmit={handleCustomSubmit} className="flex gap-1.5 pt-2 border-t border-line">
                <input
                  type="text"
                  value={customMsg}
                  onChange={(e) => setCustomMsg(e.target.value)}
                  placeholder="أو اكتب طلباً مخصصاً..."
                  className="flex-1 px-3 py-1.5 text-xs border border-line rounded-xl focus:outline-none focus:border-pine"
                />
                <button
                  type="submit"
                  disabled={sending || !customMsg.trim()}
                  className="px-3 py-1.5 bg-pine text-white text-xs font-bold rounded-xl hover:opacity-90 disabled:opacity-50"
                >
                  إرسال
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
