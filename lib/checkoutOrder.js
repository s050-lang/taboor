import { supabase } from '@/lib/supabase';
import { saveGuestInfo, saveOrder } from '@/lib/guest';

const withTimeout = (promise, ms = 20000) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

export async function submitCustomerOrder({ restaurant, lines, promo, notes, customer }) {
  const { data: sess } = await withTimeout(supabase.auth.getSession());
  if (!sess.session) {
    const { error: anonError } = await withTimeout(supabase.auth.signInAnonymously());
    if (anonError) throw anonError;
  }

  const { data: orderId, error: rpcError } = await withTimeout(
    supabase.rpc('create_order', {
      p_restaurant_id: restaurant.id,
      p_items: lines.map((l) => ({ menu_item_id: l.id, quantity: l.qty })),
      p_notes: notes.trim() || null,
      p_customer_name: customer.name,
      p_customer_phone: customer.phone,
    })
  );
  if (rpcError) throw rpcError;
  if (!orderId) throw new Error('لم يصل رقم الطلب من الخادم.');

  const extraTotal = lines.reduce((sum, l) => sum + l.extraPrice * l.qty, 0);
  const itemOptionsPayload = lines
    .filter((l) => l.optionsText || l.extraPrice > 0)
    .map((l) => ({
      menu_item_id: l.id,
      options_text: l.optionsText,
      extra_price: l.extraPrice * l.qty,
    }));

  if (promo?.code || extraTotal > 0 || itemOptionsPayload.length > 0) {
    await supabase.rpc('apply_order_extras', {
      p_order_id: orderId,
      p_promo_code: promo?.code || null,
      p_extra_total: extraTotal,
      p_item_options: itemOptionsPayload,
    });
  }

  saveGuestInfo({ name: customer.name, phone: customer.phone });
  saveOrder({
    id: orderId,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    createdAt: new Date().toISOString(),
  });

  return orderId;
}
