export function formatPrice(value) {
  return new Intl.NumberFormat('ar-SA-u-nu-latn', {
    style: 'currency',
    currency: 'SAR',
  }).format(Number(value) || 0);
}

// خطوات تتبع الطلب بالترتيب
export const ORDER_STEPS = [
  { key: 'pending', label: 'تم إرسال الطلب', hint: 'بانتظار تأكيد المطعم' },
  { key: 'preparing', label: 'قيد التحضير', hint: 'المطعم يجهّز طلبك الآن' },
  { key: 'ready_for_pickup', label: 'جاهز للاستلام', hint: 'تفضّل بالاستلام من الفرع' },
  { key: 'completed', label: 'تم الاستلام', hint: 'بالهناء والعافية' },
];

export function safeNext(value) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

export const STATUS_LABELS = {
  pending: 'جديد',
  preparing: 'قيد التحضير',
  ready_for_pickup: 'جاهز للاستلام',
  completed: 'تم التسليم',
  cancelled: 'ملغي',
};

export function formatDateTime(value) {
  return new Date(value).toLocaleString('ar-SA-u-nu-latn', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
