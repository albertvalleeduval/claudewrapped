import { motion, useReducedMotion } from 'motion/react';
import { useId } from 'react';

/**
 * Original line illustrations in the spirit of warm, hand-drawn editorial
 * drawings: loose ink outlines, flat clay and ochre fills, a slight wobble
 * from an SVG displacement filter. No traced or copied artwork.
 */

function Wobble({ id, scale = 1.4 }: { id: string; scale?: number }) {
  return (
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
      <feDisplacementMap in="SourceGraphic" scale={scale} />
    </filter>
  );
}

const ink = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** A butterfly whose wing veins fan out like the ember's rays. Wings beat slowly. */
export function Butterfly({
  size,
  wing = 'var(--clay)',
  wing2 = 'var(--ochre)',
  line = 'var(--soot)',
  paused,
  style,
}: {
  size: string;
  wing?: string;
  wing2?: string;
  line?: string;
  paused?: boolean;
  style?: React.CSSProperties;
}) {
  const reduced = useReducedMotion();
  const f = useId().replace(/:/g, '');
  const flap = !reduced && !paused;
  const upper = 'M51 47 C 58 28, 79 15, 92 22 C 99 33, 88 47, 53 51 Z';
  const lower = 'M52 53 C 68 55, 85 64, 81 80 C 73 89, 58 77, 51 57 Z';
  const veins = ['M52 49 L 88 24', 'M52 49 L 80 40', 'M52 49 L 70 22', 'M52 55 L 76 77', 'M52 55 L 66 82'];
  const side = (mirror: boolean) => (
    <motion.g
      style={{ originX: '50px', originY: '50px', transformBox: 'view-box' }}
      animate={flap ? { scaleX: mirror ? [-1, -0.55, -1] : [1, 0.55, 1] } : { scaleX: mirror ? -1 : 1 }}
      transition={flap ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } : undefined}
    >
      <path d={upper} fill={wing} stroke={line} strokeWidth={1.6} {...{ strokeLinejoin: 'round' }} />
      <path d={lower} fill={wing2} stroke={line} strokeWidth={1.6} {...{ strokeLinejoin: 'round' }} />
      {veins.map((d) => (
        <path key={d} d={d} stroke={line} strokeWidth={0.9} opacity={0.55} {...ink} />
      ))}
      <circle cx="84" cy="27" r="2.4" fill="var(--ivory)" stroke={line} strokeWidth={0.9} />
    </motion.g>
  );
  return (
    <motion.svg
      viewBox="0 0 100 100"
      style={{ width: size, height: size, overflow: 'visible', ...style }}
      aria-hidden="true"
      animate={flap ? { y: [0, -6, 0], rotate: [-4, 3, -4] } : undefined}
      transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <defs>
        <Wobble id={f} />
      </defs>
      <g filter={`url(#${f})`}>
        {side(false)}
        {side(true)}
        <path d="M50 40 C 51 50, 51 60, 50 69" stroke={line} strokeWidth={3.2} {...ink} />
        <path d="M50 39 C 48 30, 45 25, 39 21 M50 39 C 52 30, 55 25, 61 21" stroke={line} strokeWidth={1.3} {...ink} />
        <circle cx="39" cy="21" r="1.4" fill={line} />
        <circle cx="61" cy="21" r="1.4" fill={line} />
      </g>
    </motion.svg>
  );
}

/** A sprig that grows one leaf per active month; leaf size follows that month's value. */
export function Sprig({ values, size, leaf = 'var(--moss)', line = 'var(--soot)', style }: { values: number[]; size: string; leaf?: string; line?: string; style?: React.CSSProperties }) {
  const reduced = useReducedMotion();
  const f = useId().replace(/:/g, '');
  const max = Math.max(1, ...values);
  const n = values.length;
  return (
    <svg viewBox="0 0 60 120" style={{ width: size, height: `calc(${size} * 2)`, overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <Wobble id={f} scale={1.1} />
      </defs>
      <g filter={`url(#${f})`}>
        <motion.path
          d="M30 118 C 27 92, 36 66, 30 40 S 28 10, 32 2"
          stroke={line}
          strokeWidth={1.8}
          {...ink}
          initial={reduced ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.4, ease: 'easeOut', delay: 0.3 }}
        />
        {values.map((v, i) => {
          const y = 112 - (i / Math.max(1, n - 1)) * 102;
          const x = 30 + Math.sin(y / 14) * 2.5;
          const left = i % 2 === 0;
          const s = 0.35 + 0.65 * Math.sqrt(v / max);
          const len = 22 * s;
          const w = 8 * s;
          const dir = left ? -1 : 1;
          const tipX = x + dir * len;
          const tipY = y - len * 0.55;
          const d = `M${x} ${y} C ${x + dir * len * 0.3} ${y - w}, ${tipX - dir * 3} ${tipY - w * 0.4}, ${tipX} ${tipY} C ${tipX - dir * len * 0.4} ${tipY + w * 0.9}, ${x + dir * 4} ${y + w * 0.4}, ${x} ${y} Z`;
          return (
            <motion.path
              key={i}
              d={d}
              fill={v ? leaf : 'none'}
              stroke={line}
              strokeWidth={1}
              strokeLinejoin="round"
              style={{ originX: `${x}px`, originY: `${y}px`, transformBox: 'view-box' }}
              initial={reduced ? false : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 140, damping: 14, delay: 0.6 + i * 0.09 }}
            />
          );
        })}
      </g>
    </svg>
  );
}

/** A stack of paper sheets next to a mountain outline: tokens, printed. */
export function PaperStack({ ratio, size, tower = false, style }: { ratio: number; size: string; tower?: boolean; style?: React.CSSProperties }) {
  const reduced = useReducedMotion();
  const f = useId().replace(/:/g, '');
  // ratio = stack height / mountain height, drawn between 0.15 and 1.15 of the frame.
  const h = Math.max(0.15, Math.min(1.15, ratio)) * 80;
  const sheets = 16;
  return (
    <svg viewBox="0 0 120 100" style={{ width: size, height: `calc(${size} * 100 / 120)`, overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <Wobble id={f} />
      </defs>
      <g filter={`url(#${f})`}>
        {tower ? (
          <path d="M40 96 L 46 50 L 48 30 L 50 16 L 52 30 L 54 50 L 60 96 Z M44 70 L 56 70 M46 50 L 54 50" fill="var(--bisque)" stroke="var(--soot)" strokeWidth={1.4} strokeLinejoin="round" />
        ) : (
          <>
            <path d="M2 96 L 30 40 L 38 50 L 52 16 L 66 44 L 74 36 L 104 96 Z" fill="var(--bisque)" stroke="var(--soot)" strokeWidth={1.4} strokeLinejoin="round" />
            <path d="M45 33 L 52 16 L 59 31 L 55 29 L 52 33 L 48 30 Z" fill="var(--ivory)" stroke="var(--soot)" strokeWidth={1} strokeLinejoin="round" />
          </>
        )}
        <path d="M0 96 L 120 96" stroke="var(--soot)" strokeWidth={1.4} {...ink} />
        {Array.from({ length: sheets }, (_, i) => {
          const y = 96 - ((i + 1) / sheets) * h;
          const skew = (i % 3) - 1;
          return (
            <motion.g
              key={i}
              initial={reduced ? false : { opacity: 0, translateY: -14 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 20, delay: 0.6 + i * 0.06 }}
            >
              <rect x={86 + skew} y={y} width={24} height={h / sheets - 0.6} rx={0.8} fill={i % 2 ? 'var(--ivory)' : 'var(--bisque)'} stroke="var(--soot)" strokeWidth={0.8} />
            </motion.g>
          );
        })}
      </g>
    </svg>
  );
}

/** Nodes joined by soft curves: tools as a little constellation, sized by use. */
export function Constellation({ items, size, style }: { items: { name: string; count: number }[]; size: string; style?: React.CSSProperties }) {
  const reduced = useReducedMotion();
  const f = useId().replace(/:/g, '');
  const pts = [
    [26, 24],
    [70, 16],
    [86, 52],
    [48, 50],
    [16, 72],
    [64, 84],
  ];
  const max = Math.max(1, ...items.map((i) => i.count));
  const list = items.slice(0, pts.length);
  const fills = ['var(--clay)', 'var(--ochre)', 'var(--ivory)', 'var(--moss)', 'var(--kiln)', 'var(--bisque)'];
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size, overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <Wobble id={f} scale={1} />
      </defs>
      <g filter={`url(#${f})`}>
        {list.slice(1).map((_, i) => {
          const [x1, y1] = pts[i];
          const [x2, y2] = pts[i + 1];
          return (
            <motion.path
              key={i}
              d={`M${x1} ${y1} Q ${(x1 + x2) / 2 + 8} ${(y1 + y2) / 2 - 8}, ${x2} ${y2}`}
              stroke="var(--soot)"
              strokeWidth={0.9}
              strokeDasharray="2 2.4"
              {...ink}
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, delay: 0.4 + i * 0.15 }}
            />
          );
        })}
        {list.map((t, i) => {
          const r = 3.5 + Math.sqrt(t.count / max) * 9;
          const [x, y] = pts[i];
          return (
            <motion.g key={t.name} initial={reduced ? false : { scale: 0 }} animate={{ scale: 1 }} style={{ originX: `${x}px`, originY: `${y}px`, transformBox: 'view-box' }} transition={{ type: 'spring', stiffness: 160, damping: 13, delay: 0.3 + i * 0.12 }}>
              <circle cx={x} cy={y} r={r} fill={fills[i]} stroke="var(--soot)" strokeWidth={1.1} />
            </motion.g>
          );
        })}
      </g>
      {list.map((t, i) => {
        const r = 3.5 + Math.sqrt(t.count / max) * 9;
        const [x, y] = pts[i];
        return (
          <text key={t.name} x={x} y={y + r + 5.6} textAnchor="middle" fontSize="4.4" fill="var(--soot)" fontFamily="var(--sans)" fontWeight={500}>
            {t.name}
          </text>
        );
      })}
    </svg>
  );
}

/**
 * A hand-drawn dial, like a knob on an old kiln: one band per effort level,
 * shaded by how often it was used, and a needle on the weighted average.
 */
export function Dial({ levels, size, style }: { levels: { level: string; share: number }[]; size: string; style?: React.CSSProperties }) {
  const reduced = useReducedMotion();
  const f = useId().replace(/:/g, '');
  const n = levels.length;
  const cx = 60;
  const cy = 64;
  const r = 50;
  const r0 = 22;
  const at = (t: number, rad: number) => [cx - Math.cos(t * Math.PI) * rad, cy - Math.sin(t * Math.PI) * rad] as const;
  const total = levels.reduce((a, l) => a + l.share, 0) || 1;
  // Needle on the share-weighted average level, from 0 (left) to 1 (right).
  const mean = n > 1 ? levels.reduce((a, l, i) => a + (i / (n - 1)) * l.share, 0) / total : 0.5;
  const pad = 0.012;
  const bands = levels.map((l, i) => {
    const t0 = i / n + pad;
    const t1 = (i + 1) / n - pad;
    const [ax, ay] = at(t0, r);
    const [bx, by] = at(t1, r);
    const [cx1, cy1] = at(t1, r0 + 8);
    const [dx, dy] = at(t0, r0 + 8);
    return { key: l.level, d: `M${ax} ${ay} A${r} ${r} 0 0 1 ${bx} ${by} L${cx1} ${cy1} A${r0 + 8} ${r0 + 8} 0 0 0 ${dx} ${dy} Z`, share: l.share / total };
  });
  const top = Math.max(...bands.map((b) => b.share));
  const angle = -90 + mean * 180;
  return (
    <svg viewBox="0 0 120 76" style={{ width: size, height: `calc(${size} * 76 / 120)`, overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <Wobble id={f} />
      </defs>
      <g filter={`url(#${f})`}>
        <path d={`M${cx - r - 5} ${cy} A${r + 5} ${r + 5} 0 0 1 ${cx + r + 5} ${cy} Z`} fill="var(--ivory)" stroke="var(--soot)" strokeWidth={1.6} strokeLinejoin="round" />
        {bands.map((b, i) => (
          <motion.path
            key={b.key}
            d={b.d}
            fill={b.share === top ? 'var(--ochre)' : 'var(--clay)'}
            fillOpacity={b.share === top ? 1 : 0.2 + 0.8 * Math.sqrt(b.share / (top || 1))}
            stroke="var(--soot)"
            strokeWidth={1.1}
            strokeLinejoin="round"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 + i * 0.1, duration: 0.4 }}
          />
        ))}
        <motion.g
          style={{ originX: `${cx}px`, originY: `${cy}px`, transformBox: 'view-box' }}
          initial={reduced ? { rotate: angle } : { rotate: -90 }}
          animate={{ rotate: angle }}
          transition={{ type: 'spring', stiffness: 50, damping: 9, delay: 0.9 }}
        >
          <path d={`M${cx - 2.6} ${cy} L ${cx} ${cy - r + 4} L ${cx + 2.6} ${cy} Z`} fill="var(--soot)" stroke="var(--soot)" strokeWidth={1} strokeLinejoin="round" />
        </motion.g>
        <circle cx={cx} cy={cy} r={6} fill="var(--kiln)" stroke="var(--soot)" strokeWidth={1.4} />
        <path d={`M${cx - r - 12} ${cy} L ${cx + r + 12} ${cy}`} stroke="var(--soot)" strokeWidth={1.6} {...ink} />
      </g>
    </svg>
  );
}
