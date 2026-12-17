export function formatCountdown(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getGraceRemainingSeconds(calledAt, graceMinutes, nowMs) {
  if (!calledAt) return null;
  const calledMs = new Date(calledAt).getTime();
  if (!Number.isFinite(calledMs)) return null;
  const graceMs = Math.max(1, Number(graceMinutes) || 5) * 60 * 1000;
  return Math.floor((calledMs + graceMs - nowMs) / 1000);
}

export function toWhatsAppInternationalPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('966')) return digits;
  if (digits.startsWith('05') && digits.length === 10) {
    return `966${digits.slice(1)}`;
  }
  if (digits.startsWith('5') && digits.length === 9) {
    return `966${digits}`;
  }
  return digits.replace(/^0+/, '');
}

export function formatWelcomeCallMessage(ticket, restaurant) {
  const guestName = ticket?.customer_name?.trim() || 'ضيفنا الكريم';
  const ticketNumber = ticket?.ticket_number ? `#${ticket.ticket_number}` : '';
  const branchName = restaurant?.name?.trim() || '';
  const customTemplate = restaurant?.welcome_call_message?.trim();

  if (customTemplate) {
    return customTemplate
      .replace(/\{الاسم\}/g, guestName)
      .replace(/\{الرقم\}/g, ticketNumber);
  }

  const placeSuffix = branchName ? ` في ${branchName}` : '';
  return `حياك الله ${guestName}، طاولتك جاهزة الآن${placeSuffix} — تذكرة رقم ${ticketNumber}. نسعد بخدمتك.`;
}

export function openGuestCallWhatsApp(ticket, restaurant) {
  if (typeof window === 'undefined') return;
  const intlPhone = toWhatsAppInternationalPhone(ticket?.customer_phone);
  if (!intlPhone) return;

  const message = formatWelcomeCallMessage(ticket, restaurant);
  const waUrl = `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}

export async function triggerGuestLockScreenPush(ticket, restaurant) {
  if (!ticket?.id || !restaurant?.id) return;
  try {
    const bodyText = formatWelcomeCallMessage(ticket, restaurant);
    await fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        restaurantId: restaurant.id,
        ticketId: ticket.id,
        customerPhone: ticket.customer_phone || null,
        title: `حان دورك الآن — تذكرة #${ticket.ticket_number}`,
        body: bodyText,
        url: `/queue/${restaurant.slug || restaurant.id}?ticket=${ticket.id}`,
      }),
    });
  } catch {
    // تجاهل أخطاء الإشعار الصامتة لضمان استمرار عمل الفرع
  }
}
