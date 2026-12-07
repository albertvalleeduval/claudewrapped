import { motion, useReducedMotion } from 'motion/react';
import type { Stats } from '../types';

/** Deterministic pseudo-random numbers so a given dataset always draws the same ember. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** One value in [0, 1] per calendar month: the shape of the year. */
export function raysFromStats(stats: Stats): number[] {
  const byMonth = new Map(stats.activity.byMonth.map((m) => [Number(m.month.slice(5, 7)), m.messages]));
  const max = Math.max(1, ...byMonth.values());
  return Array.from({ length: 12 }, (_, i) => (byMonth.get(i + 1) ?? 0) / max);
}

interface Props {
  rays: number[];
  size: string;
  color: string;
  /** Optional colour per ray (falls back to `color`). */
  colors?: string[];
  core?: string;
  seed?: number;
  spin?: boolean;
  paused?: boolean;
  grow?: boolean;
  weight?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * The ember: an uneven asterisk whose rays are drawn from data. Rays with no
 * activity stay as short stubs so the shape always reads as a whole.
 */
export function Ember({ rays, size, color, colors, core, seed = 7, spin = true, paused, grow = true, weight = 7.5, className, style }: Props) {
  const reduced = useReducedMotion();
  const rand = rng(seed);
  const n = rays.length;
  const lines = rays.map((v, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2 + (rand() - 0.5) * 0.22;
    const inner = 6 + rand() * 3;
    const len = 14 + Math.sqrt(v) * 32 + rand() * 3;
    return {
      x1: 50 + Math.cos(a) * inner,
      y1: 50 + Math.sin(a) * inner,
      x2: 50 + Math.cos(a) * len,
      y2: 50 + Math.sin(a) * len,
      w: weight * (0.75 + rand() * 0.5),
    };
  });
  const animate = !reduced && grow;
  return (
    <motion.svg
      viewBox="0 0 100 100"
      className={className}
      style={{ width: size, height: size, overflow: 'visible', ...style }}
      aria-hidden="true"
      animate={!reduced && spin && !paused ? { rotate: 360 } : undefined}
      transition={{ rotate: { duration: 60, ease: 'linear', repeat: Infinity } }}
    >
      {lines.map((l, i) => (
        <motion.line
          key={i}
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
          stroke={colors?.[i] ?? color}
          strokeWidth={l.w}
          strokeLinecap="round"
          initial={animate ? { pathLength: 0, opacity: 0 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ delay: 0.15 + i * 0.05, type: 'spring', stiffness: 120, damping: 18 }}
        />
      ))}
      {core && <circle cx="50" cy="50" r="5.5" fill={core} />}
    </motion.svg>
  );
}
