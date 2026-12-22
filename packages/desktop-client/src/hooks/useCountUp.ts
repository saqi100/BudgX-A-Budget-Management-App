import { useLayoutEffect, useRef, useState } from 'react';

import { isStill } from '#style/motion';

const DURATION_MS = 500;
// The last number shown under each name, so coming back to a page after a
// change counts from the old number to the new one.
const lastShown = new Map<string, number>();

/** Counts a number up or down to its new value. Jumps straight there when
 * animations are off or the person prefers reduced motion. */
export function useCountUp(target: number, name: string) {
  const [value, setValue] = useState(0);
  const shownRef = useRef(0);
  const hasStartedRef = useRef(false);

  useLayoutEffect(() => {
    // Zero before the first real number only means "not loaded yet".
    if (target === 0 && !hasStartedRef.current) return;
    let from = shownRef.current;
    if (!hasStartedRef.current) {
      hasStartedRef.current = true;
      const last = lastShown.get(name);
      from = last !== undefined && last !== target ? last : 0;
    }
    if (isStill() || from === target) {
      shownRef.current = target;
      lastShown.set(name, target);
      setValue(target);
      return;
    }
    setValue(from);
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, Math.max(0, (now - start) / DURATION_MS));
      const eased = 1 - Math.pow(1 - p, 3);
      shownRef.current = Math.round(from + (target - from) * eased);
      setValue(shownRef.current);
      if (p < 1) frame = requestAnimationFrame(tick);
      else lastShown.set(name, target);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, name]);

  return value;
}
