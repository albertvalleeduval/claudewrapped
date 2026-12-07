import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/still';

export interface BarRow {
  key: string;
  label: string;
  /** 0 to 100. */
  pct: number;
  color: string;
  strong?: boolean;
}

/** Horizontal progress bars: name, a bar out of 100%, and the percentage. */
export function Bars({ rows, delay = 0, track = 'color-mix(in srgb, currentColor 16%, transparent)', size = 'calc(var(--u) * 3.8)' }: { rows: BarRow[]; delay?: number; track?: string; size?: string }) {
  const reduced = useReducedMotion();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', columnGap: 'calc(var(--u) * 3)', rowGap: 'calc(var(--u) * 2.2)', fontSize: size }}>
      {rows.map((r, i) => (
        <div key={r.key} style={{ display: 'contents' }}>
          <span style={{ fontWeight: r.strong ? 600 : 450, whiteSpace: 'nowrap' }}>{r.label}</span>
          <span style={{ height: 'calc(var(--u) * 2)', borderRadius: 99, background: track, overflow: 'hidden', display: 'block' }}>
            <motion.span
              style={{ display: 'block', height: '100%', width: `${Math.max(1.5, r.pct)}%`, borderRadius: 99, background: r.color, transformOrigin: 'left center' }}
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ type: 'spring', stiffness: 90, damping: 20, delay: delay + i * 0.08 }}
            />
          </span>
          <span className="mono" style={{ fontSize: '0.86em', opacity: 0.8, textAlign: 'right' }}>
            {r.pct < 1 ? '<1' : Math.round(r.pct)}%
          </span>
        </div>
      ))}
    </div>
  );
}
