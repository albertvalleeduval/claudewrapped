import { animate } from 'motion/react';
import { useReducedMotion } from '../lib/still';
import { useEffect, useRef } from 'react';

interface Props {
  to: number;
  format?: (n: number) => string;
  delay?: number;
  duration?: number;
  className?: string;
  /** Raise Fraunces' SOFT axis while counting: the number "softens in the kiln". */
  soften?: boolean;
}

export function CountUp({ to, format = (n) => Math.round(n).toLocaleString('en-US'), delay = 0.3, duration = 1.4, className, soften = true }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const paint = (v: number, t: number) => {
      el.textContent = formatRef.current(v);
      if (soften) el.style.fontVariationSettings = `'opsz' 144, 'SOFT' ${Math.round(t * 100)}, 'WONK' 0`;
    };
    if (reduced) {
      paint(to, 1);
      return;
    }
    paint(0, 0);
    const controls = animate(0, to, {
      delay,
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => paint(v, to ? v / to : 1),
    });
    return () => controls.stop();
  }, [to, delay, duration, reduced, soften]);

  return (
    <span ref={ref} className={className}>
      {format(reduced ? to : 0)}
    </span>
  );
}
