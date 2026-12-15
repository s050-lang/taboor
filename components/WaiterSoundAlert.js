'use client';

import { useEffect, useRef, useState } from 'react';

let sharedCtx = null;

function getAudioCtx() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) sharedCtx = new AudioCtx();
  if (sharedCtx.state === 'suspended') sharedCtx.resume().catch(() => {});
  return sharedCtx;
}

export function playWaiterBell() {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const notes = [1046.5, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.45, ctx.currentTime + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.45);
    });
  } catch {}
}

export default function WaiterSoundAlert({ callIds = [] }) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const seenIds = useRef(new Set());
  const firstRun = useRef(true);

  useEffect(() => {
    const unlock = () => getAudioCtx();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    if (firstRun.current) {
      callIds.forEach((id) => seenIds.current.add(id));
      firstRun.current = false;
      return;
    }
    let hasNew = false;
    callIds.forEach((id) => {
      if (!seenIds.current.has(id)) {
        seenIds.current.add(id);
        hasNew = true;
      }
    });
    if (hasNew && soundEnabled) playWaiterBell();
  }, [callIds, soundEnabled]);

  useEffect(() => {
    if (!soundEnabled || callIds.length === 0) return;
    const timer = setInterval(() => playWaiterBell(), 8000);
    return () => clearInterval(timer);
  }, [soundEnabled, callIds.length]);

  return (
    <button
      type="button"
      onClick={() => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        if (next) playWaiterBell();
      }}
      className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
        soundEnabled ? 'border-amber-400 bg-amber-100 text-amber-950' : 'border-line bg-white text-ink/60'
      }`}
    >
      {soundEnabled ? '🛎️ جرس النادل: مفعّل (تجربة)' : '🔕 جرس النادل: مكتوم'}
    </button>
  );
}
