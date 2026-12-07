import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/still';

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * A year as a grid of days, one column per week (Monday on top), like a
 * GitHub contribution graph. Levels are quartiles of the active days.
 */
export function YearGrid({
  year,
  values,
  colors,
  empty,
  highlight,
  highlightColor = 'var(--ochre)',
  gap = 0.22,
  animate = true,
}: {
  year: number;
  values: Record<string, number>;
  /** Four colours, from quiet to busy. */
  colors: [string, string, string, string];
  empty: string;
  highlight?: string | null;
  highlightColor?: string;
  gap?: number;
  animate?: boolean;
}) {
  const reduced = useReducedMotion();
  const first = new Date(year, 0, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInYear = (new Date(year + 1, 0, 1).getTime() - first.getTime()) / 864e5;
  const weeks = Math.ceil((daysInYear + offset) / 7);
  const active = Object.values(values).filter((v) => v > 0).sort((a, b) => a - b);
  const q = (p: number) => active[Math.min(active.length - 1, Math.floor(active.length * p))] ?? 0;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (v: number) => (v <= cuts[0] ? 0 : v <= cuts[1] ? 1 : v <= cuts[2] ? 2 : 3);
  const cells = [];
  for (let i = 0; i < daysInYear; i++) {
    const d = new Date(year, 0, 1 + i);
    const k = key(d);
    const v = values[k] || 0;
    const col = Math.floor((i + offset) / 7);
    const row = (i + offset) % 7;
    cells.push(
      <motion.rect
        key={k}
        x={col + gap / 2}
        y={row + gap / 2}
        width={1 - gap}
        height={1 - gap}
        rx={0.22}
        fill={k === highlight ? highlightColor : v ? colors[level(v)] : empty}
        initial={animate && !reduced ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 + col * 0.018, duration: 0.3 }}
      />,
    );
  }
  return (
    <svg viewBox={`0 0 ${weeks} 7`} style={{ width: '100%', display: 'block' }} role="img" aria-label={`${active.length} active days in ${year}`}>
      {cells}
    </svg>
  );
}

const LANG_COLORS = ['var(--clay)', 'var(--ochre)', 'var(--glaze)', 'var(--moss)', 'var(--kiln)', 'var(--bisque)'];

/** One stacked bar of language shares, with a compact legend. */
export function LanguageBar({ languages, height = 'calc(var(--u) * 2.6)', legendSize = 'calc(var(--u) * 3.2)', max = 5, delay = 0.6, legendOther = true }: { languages: { name: string; share: number }[]; height?: string; legendSize?: string; max?: number; delay?: number; legendOther?: boolean }) {
  const reduced = useReducedMotion();
  const list = languages.slice(0, max);
  const rest = Math.max(0, 100 - list.reduce((a, l) => a + l.share, 0));
  const parts = rest > 0.5 ? [...list, { name: 'Other', share: rest }] : list;
  return (
    <div>
      <div style={{ display: 'flex', height, borderRadius: 99, overflow: 'hidden', gap: 2 }}>
        {parts.map((l, i) => (
          <motion.span
            key={l.name}
            style={{ flex: l.share, background: l.name === 'Other' ? 'color-mix(in srgb, currentColor 18%, transparent)' : LANG_COLORS[i % LANG_COLORS.length], transformOrigin: 'left center' }}
            initial={reduced ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ type: 'spring', stiffness: 90, damping: 20, delay: delay + i * 0.08 }}
          />
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35em 1em', marginTop: '0.7em', fontSize: legendSize }}>
        {parts.filter((l) => legendOther || l.name !== 'Other').map((l, i) => (
          <span key={l.name} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4em' }}>
            <i style={{ width: '0.7em', height: '0.7em', borderRadius: 99, background: l.name === 'Other' ? 'color-mix(in srgb, currentColor 18%, transparent)' : LANG_COLORS[i % LANG_COLORS.length], display: 'inline-block' }} />
            {l.name} <span style={{ opacity: 0.6 }}>{Math.round(l.share)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * A number and its unit. Figures use the text face with tabular numerals: in a
 * monospaced face the thousands comma takes a full cell and reads "2 , 837".
 */
export function Num({ n, unit }: { n: string; unit?: string }) {
  return (
    <span>
      <span className="num">{n}</span>
      {unit && <span style={{ fontFamily: 'var(--sans)', fontSize: '0.86em', marginLeft: '0.28em' }}>{unit}</span>}
    </span>
  );
}
