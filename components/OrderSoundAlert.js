'use client';

import { useEffect, useRef, useState } from 'react';

function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.18);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + idx * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.18);
      osc.stop(ctx.currentTime + idx * 0.18 + 0.48);
    });
  } catch {
    // تجاهل إذا منع المتصفح التشغيل التلقائي
  }
}

export default function OrderSoundAlert({ pendingIds = [] }) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const seenIds = useRef(new Set());
  const firstRun = useRef(true);

  useEffect(() => {
    if (firstRun.current) {
      pendingIds.forEach((id) => seenIds.current.add(id));
      firstRun.current = false;
      return;
    }

    let hasNew = false;
    pendingIds.forEach((id) => {
      if (!seenIds.current.has(id)) {
        seenIds.current.add(id);
        hasNew = true;
      }
    });

    if (hasNew && soundEnabled) {
      playOrderChime();
    }
  }, [pendingIds, soundEnabled]);

  useEffect(() => {
    if (!soundEnabled || pendingIds.length === 0) return;
    const timer = setInterval(() => {
      playOrderChime();
    }, 12000);
    return () => clearInterval(timer);
  }, [soundEnabled, pendingIds.length]);

  function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) playOrderChime();
  }

  return (
    <button
      type="button"
      onClick={toggleSound}
      className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
        soundEnabled
          ? 'border-pine/30 bg-pine/10 text-pine hover:bg-pine/20'
          : 'border-line bg-white text-ink/60 hover:text-ink'
      }`}
    >
      {soundEnabled ? '🔔 التنبيه الصوتي: مفعّل' : '🔕 التنبيه الصوتي: مكتوم'}
    </button>
  );
}
