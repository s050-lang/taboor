'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getGuestInfo } from '@/lib/guest';

export default function ReorderButton({ restaurantId, items = [], customerName, customerPhone }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleReorder() {
    if (!restaurantId || items.length === 0) return;
    setBusy(true);
    setError('');

    const guest = getGuestInfo() || {};
    const name = customerName || guest.name || '';
    const phone = customerPhone || guest.phone || '';

    const payloadItems = items
      .filter((it) => it.menu_item_id)
      .map((it) => ({
        menu_item_id: it.menu_item_id,
        quantity: it.quantity || 1,
        notes: it.notes || null,
      }));

    if (payloadItems.length === 0) {
      setError('تعذّر العثور على أصناف هذا الطلب لإعادته.');
      setBusy(false);
      return;
    }

    const { data: newOrderId, error: rpcError } = await supabase.rpc('create_order', {
      p_restaurant_id: restaurantId,
      p_items: payloadItems,
      p_notes: null,
      p_customer_name: name,
      p_customer_phone: phone,
    });

    setBusy(false);

    if (rpcError) {
      setError(rpcError.message || 'تعذّر إعادة الطلب حالياً.');
      return;
    }

    if (newOrderId) {
      router.push(`/order/${newOrderId}`);
    }
  }

  return (
    <div className="mt-4">
      {error && (
        <p className="mb-2 rounded-xl bg-danger/10 p-2.5 text-center text-xs font-bold text-danger">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={handleReorder}
        disabled={busy}
        className="w-full rounded-xl bg-pine py-3 text-sm font-bold text-white shadow-sm hover:bg-pine-dark disabled:opacity-60 transition"
      >
        {busy ? 'جاري إرسال الطلب...' : 'إعادة نفس الطلب مرة أخرى'}
      </button>
    </div>
  );
}
