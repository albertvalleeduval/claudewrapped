import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/still';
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
  seed?: number;
  spin?: boolean;
  paused?: boolean;
  grow?: boolean;
  /** Width of a ray at its tip, in a 100-unit box. */
  weight?: number;
  className?: string;
  style?: React.CSSProperties;
}

/** A ray as a slim wedge: a point at the centre, widening to a round tip. */
function rayPath(a: number, len: number, w: number) {
  const c = 50;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const px = -uy;
  const py = ux;
  const tip = w / 2;
  const base = w * 0.12;
  const f = (n: number) => n.toFixed(2);
  const tx = c + ux * (len - tip);
  const ty = c + uy * (len - tip);
  return [
    `M${f(c + px * base)} ${f(c + py * base)}`,
    `L${f(tx + px * tip)} ${f(ty + py * tip)}`,
    `A${f(tip)} ${f(tip)} 0 0 0 ${f(tx - px * tip)} ${f(ty - py * tip)}`,
    `L${f(c - px * base)} ${f(c - py * base)}`,
    'Z',
  ].join(' ');
}

/**
 * The ember: an uneven spark whose rays all leave one shared centre and whose
 * lengths come from data. Rays with no activity stay as short stubs so the
 * shape always reads as a whole. No disc in the middle: the rays meet there.
 */
export function Ember({ rays, size, color, colors, seed = 7, spin = true, paused, grow = true, weight = 7.5, className, style }: Props) {
  const reduced = useReducedMotion();
  const rand = rng(seed);
  const n = rays.length;
  const shapes = rays.map((v, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2 + (rand() - 0.5) * 0.18;
    const len = 16 + Math.sqrt(v) * 30 + rand() * 3;
    const w = weight * (0.8 + rand() * 0.4);
    return rayPath(a, len, w);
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
      {shapes.map((d, i) => (
        <motion.path
          key={i}
          d={d}
          fill={colors?.[i] ?? color}
          style={{ originX: '50px', originY: '50px', transformBox: 'view-box' }}
          initial={animate ? { scale: 0, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.15 + i * 0.05, type: 'spring', stiffness: 120, damping: 18 }}
        />
      ))}
    </motion.svg>
  );
}
