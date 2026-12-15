'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { BellRing, Send, CheckCircle2, X } from 'lucide-react';

export default function TableServiceBar({ restaurant, tableNumber }) {
  const [isOpen, setIsOpen] = useState(false);
  const [customMsg, setCustomMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  // إظهار الشريط فقط إذا كان العميل داخل المطعم (يمتلك رقم طاولة)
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
          <BellRing className="w-5 h-5 animate-bounce" />
          <span className="text-sm">خدمة الطاولة ({tableNumber})</span>
        </button>
      ) : (
        <div className="w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 p-4">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-500" />
              <span className="font-bold text-sm text-gray-900">طاولة رقم {tableNumber}</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          {sentSuccess ? (
            <div className="py-6 text-center text-emerald-600 flex flex-col items-center gap-2">
              <CheckCircle2 className="w-8 h-8" />
              <p className="text-sm font-bold">تم إرسال طلبك للنادل بنجاح!</p>
            </div>
          ) : (
            <>
              <p className="text-xs text-gray-500 mb-2">اختر خدمة سريعة:</p>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {quickServices.map((service, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={sending}
                    onClick={() => sendCall(service)}
                    className="px-3 py-1.5 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors disabled:opacity-50"
                  >
                    {service}
                  </button>
                ))}
              </div>

              <form onSubmit={handleCustomSubmit} className="flex gap-1.5 pt-2 border-t border-gray-100">
                <input
                  type="text"
                  value={customMsg}
                  onChange={(e) => setCustomMsg(e.target.value)}
                  placeholder="أو اكتب طلباً مخصصاً..."
                  className="flex-1 px-3 py-1.5 text-xs border border-gray-200 rounded-xl focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={sending || !customMsg.trim()}
                  className="p-2 bg-gray-900 text-white rounded-xl hover:bg-gray-800 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
