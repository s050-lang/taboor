export function printCashierReceipt(order, restaurantName) {
  const win = window.open('', '_blank', 'width=340,height=600');
  if (!win) {
    alert('يرجى السماح بالنوافذ المنبثقة لطباعة الفاتورة.');
    return;
  }

  const itemsHtml = (order.order_items || [])
    .map(
      (it) => `
      <tr>
        <td style="padding:4px 0;">
          <strong>${it.quantity} × ${it.item_name}</strong>
          ${it.selected_options ? `<div style="font-size:11px;color:#444;">+ ${it.selected_options}</div>` : ''}
        </td>
        <td style="text-align:left;padding:4px 0;">${Number(it.line_total).toFixed(2)}</td>
      </tr>`
    )
    .join('');

  const discountHtml =
    Number(order.discount_amount) > 0
      ? `<tr><td>خصم (${order.promo_code})</td><td style="text-align:left;">-${Number(order.discount_amount).toFixed(2)}</td></tr>`
      : '';

  win.document.write(`
    <html dir="rtl" lang="ar">
      <head>
        <title>فاتورة #${order.order_number}</title>
        <style>
          body { font-family: Tahoma, Arial, sans-serif; width: 76mm; margin: 0 auto; padding: 8px; color: #000; font-size: 13px; }
          .center { text-align: center; }
          .divider { border-top: 1px dashed #000; margin: 8px 0; }
          table { width: 100%; border-collapse: collapse; }
          .big { font-size: 24px; font-weight: bold; margin: 4px 0; }
        </style>
      </head>
      <body>
        <div class="center">
          <div style="font-size:16px;font-weight:bold;">${restaurantName || 'طابور - TABOOR'}</div>
          <div style="font-size:11px;">فاتورة طلب استلام</div>
          <div class="big">#${order.order_number}</div>
          <div style="font-size:11px;">${new Date(order.created_at).toLocaleString('ar-SA')}</div>
        </div>
        <div class="divider"></div>
        <div><strong>العميل:</strong> ${order.customer_name || 'عميل'}</div>
        <div><strong>الجوال:</strong> <span dir="ltr">${order.customer_phone || '-'}</span></div>
        ${order.notes ? `<div style="margin-top:4px;"><strong>ملاحظة:</strong> ${order.notes}</div>` : ''}
        <div class="divider"></div>
        <table>${itemsHtml}</table>
        <div class="divider"></div>
        <table>
          ${discountHtml}
          <tr style="font-size:16px;font-weight:bold;">
            <td>الإجمالي المطلوب</td>
            <td style="text-align:left;">${Number(order.total).toFixed(2)} ر.س</td>
          </tr>
        </table>
        <div class="divider"></div>
        <div class="center" style="font-size:11px;">الدفع نقداً عند الاستلام • شكراً لطلبكم</div>
        <script>window.onload = function() { window.print(); window.close(); };</script>
      </body>
    </html>
  `);
  win.document.close();
}
