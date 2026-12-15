'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { formatDateTime } from '@/lib/format';

export default function PartnerRequestsPanel({ onSelectPartner }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('partner_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);
    setRequests(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function updateStatus(id, status) {
    const { error } = await supabase
      .from('partner_requests')
      .update({ status })
      .eq('id', id);
    if (!error) {
      setRequests((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item))
      );
    }
  }

  function buildWhatsAppUrl(req) {
    let digits = String(req?.phone || req?.mobile || req?.phone_number || '').replace(/\D/g, '');
    if (!digits) return '#';

    if (digits.startsWith('00')) {
      digits = digits.slice(2);
    }
    if (digits.startsWith('05')) {
      digits = '966' + digits.slice(1);
    } else if (digits.startsWith('5') && digits.length === 9) {
      digits = '966' + digits;
    }

    const codeLine = req?.activation_code
      ? `\nكود التفعيل الخاص بكم: *${req.activation_code}*`
      : '';

    const loginLink = `\nرابط دخول لوحة تحكم المطعم:\nhttps://taboorapp.com`;

    const text = encodeURIComponent(
      `مرحباً ${req?.owner_name || ''}، معك فريق منصة طابور (TABOOR).\nتم قبول طلب انضمام "${req?.restaurant_name || ''}".${codeLine}${loginLink}`
    );

    return 'https://wa.me' + '/' + digits + '?text=' + text;
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">
          طلبات انضمام المطاعم ({requests.length})
        </h2>
        <button
          type="button"
          onClick={loadRequests}
          className="text-sm text-pine underline"
        >
          تحديث
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-ink/60">جاري تحميل طلبات الشركاء...</p>
      ) : requests.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-ink/60">
          لا توجد طلبات انضمام جديدة حالياً. ستظهر هنا فور تسجيل أي مطعم عبر صفحة "انضم كشريك".
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {requests.map((req) => (
            <div
              key={req.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-ink">
                      {req.restaurant_name}
                      {req.branch_name && (
                        <span className="text-sm text-ink/60"> — {req.branch_name}</span>
                      )}
                    </h3>
                    <p className="mt-0.5 text-xs text-ink/65">
                      المسؤول: <strong>{req.owner_name}</strong> • المدينة: {req.city || 'غير محدد'}
                    </p>
                    <p className="mt-0.5 text-xs text-ink/65" dir="ltr">
                      {req.phone} • {formatDateTime(req.created_at)}
                    </p>
                    {req.activation_code && (
                      <p className="mt-1 text-xs font-bold text-pine">
                        كود التفعيل:{' '}
                        <span
                          className="rounded bg-pine/10 px-2 py-0.5 tracking-widest"
                          dir="ltr"
                        >
                          {req.activation_code}
                        </span>
                      </p>
                    )}
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      req.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : req.status === 'rejected'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {req.status === 'approved'
                      ? 'مقبول'
                      : req.status === 'rejected'
                      ? 'مرفوض'
                      : 'بانتظار التواصل'}
                  </span>
                </div>

                {req.notes && (
                  <p className="mt-2 rounded-xl bg-cream/60 p-2 text-xs text-ink/80">
                    ملاحظات: {req.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2 text-xs">
                <a
                  href={buildWhatsAppUrl(req)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                >
                  تواصل واتساب
                </a>

                {onSelectPartner && (
                  <button
                    type="button"
                    onClick={() => onSelectPartner(req)}
                    className="rounded-full border border-pine/40 bg-pine/10 px-3 py-1.5 font-bold text-pine hover:bg-pine/20"
                  >
                    + تعبئة كنموذج مطعم
                  </button>
                )}

                {req.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateStatus(req.id, 'approved')}
                      className="rounded-full border border-line px-3 py-1.5 font-medium text-emerald-700 hover:bg-emerald-50"
                    >
                      ✓ تم القبول
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(req.id, 'rejected')}
                      className="rounded-full border border-line px-3 py-1.5 font-medium text-danger hover:bg-red-50"
                    >
                      ✕ رفض
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
