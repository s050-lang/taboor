'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { evaluatePrepTimeOnFeedback } from '@/lib/prepTime';

export default function PickupFeedbackCard({ order, restaurant, onCompleted }) {
  const [submitting, setSubmitting] = useState(false);
  const [submittedChoice, setSubmittedChoice] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  if (!order || !restaurant) return null;

  const currentMinPrep =
    Number(restaurant.min_prep_time_minutes ?? restaurant.min_prep_time) || 5;

  async function handleChoice(onTime) {
    if (submitting || submittedChoice !== null) return;
    setSubmitting(true);
    setErrorMessage('');

    try {
      const nextStats = evaluatePrepTimeOnFeedback({
        currentPrepTime: restaurant.prep_time_minutes,
        minPrepTime: currentMinPrep,
        lateStreak: restaurant.late_pickup_streak,
        onTimeStreak: restaurant.on_time_streak,
        onTime,
      });

      const payload = {
        prep_time_minutes: nextStats.prep_time_minutes,
        min_prep_time_minutes: nextStats.min_prep_time_minutes,
        late_pickup_streak: nextStats.late_pickup_streak,
        on_time_streak: nextStats.on_time_streak,
      };

      const { error: restaurantError } = await supabase
        .from('restaurants')
        .update(payload)
        .eq('id', restaurant.id);

      if (restaurantError) throw restaurantError;

      setSubmittedChoice(onTime ? 'on_time' : 'late');
      onCompleted?.({ ...nextStats, ...payload });
    } catch {
      setErrorMessage('تعذّر حفظ التقييم حاليًا، حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="تقييم وقت الاستلام"
      className="rounded-2xl border border-line bg-white p-4 shadow-sm"
    >
      <p className="text-sm font-bold text-ink">
        هل استلمت طلبك في الوقت المحدد؟
      </p>
      <p className="mt-1 text-xs text-ink/65">
        ملاحظتك تساعدنا على جعل وقت التحضير المتوقع أكثر دقة.
      </p>

      {submittedChoice ? (
        <div className="mt-3 rounded-xl bg-pine-soft px-3.5 py-2.5 text-xs font-semibold text-pine">
          {submittedChoice === 'on_time'
            ? 'شكرًا لتأكيدك، يسعدنا استلامك لطلبك في الوقت.'
            : 'تم تسجيل ملاحظتك وسيساعد ذلك في تحسين دقة وقت التحضير المتوقع.'}
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleChoice(true)}
            className="flex-1 rounded-xl bg-pine px-3 py-2 text-xs font-bold text-white transition hover:bg-pine-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'جاري الحفظ...' : 'نعم، في الوقت'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleChoice(false)}
            className="flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-xs font-bold text-ink transition hover:border-pine disabled:cursor-not-allowed disabled:opacity-50"
          >
            لا، تأخر عن الوقت
          </button>
        </div>
      )}

      {errorMessage && (
        <p className="mt-2.5 rounded-lg bg-danger/10 px-3 py-1.5 text-xs font-medium text-danger">
          {errorMessage}
        </p>
      )}
    </section>
  );
}
