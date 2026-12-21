import { useCallback, useEffect, useRef, useState } from 'react';

export function useQueueSound(enabled) {
  const audio = useRef(null);
  const [ready, setReady] = useState(false);

  const unlock = useCallback(() => {
    if (!enabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const ctx = audio.current ??= new Audio();
      ctx.onstatechange = () => setReady(ctx.state === 'running');
      if (ctx.state !== 'running') ctx.resume().catch(() => setReady(false));
      setReady(ctx.state === 'running');
      return ctx;
    } catch {
      setReady(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    function activate() {
      if (audio.current?.state !== 'running') unlock();
    }
    window.addEventListener('click', activate, true);
    window.addEventListener('keydown', activate, true);
    return () => {
      window.removeEventListener('click', activate, true);
      window.removeEventListener('keydown', activate, true);
      if (audio.current) {
        audio.current.onstatechange = null;
        audio.current.close().catch(() => {});
        audio.current = null;
      }
      setReady(false);
    };
  }, [enabled, unlock]);

  const chime = useCallback((test = false) => {
    const ctx = test ? unlock() : audio.current;
    if (!ctx || (!test && ctx.state !== 'running')) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.51);
  }, [unlock]);

  return { ready, chime };
}
