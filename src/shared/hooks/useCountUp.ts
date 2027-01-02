import { useEffect, useRef, useState } from 'react';

/** True when numbers should jump instead of count: less motion asked for, no rAF, or tests. */
function still(): boolean {
  if (import.meta.env.MODE === 'test' || typeof requestAnimationFrame !== 'function') return true;
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A whole number that counts from where it was to `target` over `ms`,
 * easing out. Jumps straight there when the user prefers less motion.
 */
export function useCountUp(target: number, ms = 600): number {
  const skip = still();
  const [value, setValue] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (skip) return;
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const v = Math.round(start + (target - start) * (1 - (1 - p) ** 3));
      from.current = v;
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, skip]);

  return skip ? target : value;
}
