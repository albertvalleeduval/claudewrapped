import { motion } from 'motion/react';
import { useReducedMotion, useStill } from '../lib/still';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  style?: React.CSSProperties;
  as?: 'div' | 'p' | 'h1' | 'h2' | 'span' | 'li';
}

/** One beat of a slide: rises into place on a spring. Crossfades under reduced motion. */
export function Reveal({ children, delay = 0, y = 28, className, style, as = 'div' }: Props) {
  const reduced = useReducedMotion();
  const still = useStill();
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      style={style}
      initial={still ? false : reduced ? { opacity: 0 } : { opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduced ? { duration: 0.3, delay } : { type: 'spring', stiffness: 180, damping: 22, delay }}
    >
      {children}
    </Tag>
  );
}

/** A hand-drawn arrow for margin notes. */
export function Scribble({ color = 'currentColor', delay = 0.9, flip = false }: { color?: string; delay?: number; flip?: boolean }) {
  const reduced = useReducedMotion();
  return (
    <svg viewBox="0 0 60 40" style={{ width: 'calc(var(--u) * 12)', transform: flip ? 'scaleX(-1)' : undefined, overflow: 'visible' }} aria-hidden="true">
      <motion.path
        d="M4 34 C 14 30, 26 22, 34 12 S 50 4, 54 6 M44 3 L55 6 L48 15"
        fill="none"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay, duration: 0.7, ease: 'easeOut' }}
      />
    </svg>
  );
}
