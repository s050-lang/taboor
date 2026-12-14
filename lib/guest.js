// حفظ بيانات الزبون وطلباته في متصفحه (localStorage) للطلب السريع بدون حساب
const GUEST_KEY = 'taboor:guest';
const ORDERS_KEY = 'taboor:orders';

export function getGuestInfo() {
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_KEY));
    return { name: v?.name || '', phone: v?.phone || '' };
  } catch {
    return { name: '', phone: '' };
  }
}

export function saveGuestInfo(info) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify({ name: info.name, phone: info.phone }));
  } catch {}
}

export function getSavedOrders() {
  try {
    const v = JSON.parse(localStorage.getItem(ORDERS_KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// order = { id, restaurantId, restaurantName, createdAt }
export function saveOrder(order) {
  try {
    const list = [order, ...getSavedOrders().filter((o) => o.id !== order.id)].slice(0, 10);
    localStorage.setItem(ORDERS_KEY, JSON.stringify(list));
  } catch {}
}
