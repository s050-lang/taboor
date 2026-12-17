// lib/prepTime.js

export function evaluatePrepTimeOnFeedback({
  currentPrepTime = 15,
  minPrepTime = 5,
  lateStreak = 0,
  onTimeStreak = 0,
  stepMinutes = 5,
  lateThreshold = 3,
  recoveryThreshold = 5,
  floorMinutes = 5,
  onTime,
}) {
  const prep = Number(currentPrepTime) || 15;
  const minAllowed = Number(minPrepTime) || floorMinutes;

  if (!onTime) {
    const nextLateStreak = Number(lateStreak) + 1;

    if (nextLateStreak >= lateThreshold) {
      const nextPrep = prep + stepMinutes;
      return {
        prep_time_minutes: nextPrep,
        min_prep_time_minutes: Math.max(minAllowed, nextPrep),
        late_pickup_streak: 0,
        on_time_streak: 0,
        adjusted: 'increased',
      };
    }

    return {
      prep_time_minutes: prep,
      min_prep_time_minutes: minAllowed,
      late_pickup_streak: nextLateStreak,
      on_time_streak: 0,
      adjusted: 'none',
    };
  }

  // في حال الاستلام في الوقت المحدد
  const nextOnTimeStreak = Number(onTimeStreak) + 1;

  if (nextOnTimeStreak >= recoveryThreshold) {
    const nextPrep = Math.max(floorMinutes, prep - stepMinutes);
    const nextMinAllowed = Math.max(floorMinutes, minAllowed - stepMinutes);

    return {
      prep_time_minutes: nextPrep,
      min_prep_time_minutes: Math.min(nextMinAllowed, nextPrep),
      late_pickup_streak: 0,
      on_time_streak: 0,
      adjusted: 'decreased',
    };
  }

  return {
    prep_time_minutes: prep,
    min_prep_time_minutes: minAllowed,
    late_pickup_streak: 0,
    on_time_streak: nextOnTimeStreak,
    adjusted: 'none',
  };
}

export function canRestaurantSetPrepTime({ requestedMinutes, minPrepTime = 5 }) {
  const requested = Number(requestedMinutes);
  const minimum = Number(minPrepTime) || 5;

  if (!Number.isFinite(requested) || requested <= 0) {
    return { allowed: false, reason: 'أدخل وقت تحضير صحيح بالدقائق.' };
  }

  if (requested < minimum) {
    return {
      allowed: false,
      reason: `الحد الأدنى المسموح حاليًا هو ${minimum} دقيقة بسبب تأخر الاستلام السابق، وسينخفض تلقائيًا عند تحسن التسليم.`,
    };
  }

  return { allowed: true, reason: '' };
}
