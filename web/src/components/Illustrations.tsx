import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/still';
import { useId } from 'react';
import type { LandmarkKind } from '../lib/paper';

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
      transition={flap ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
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

/** Ink outlines for the thing the stack is measured against, drawn 80 units tall (y 16 to 96). */
function LandmarkGlyph({ kind }: { kind: LandmarkKind }) {
  const line = { stroke: 'var(--soot)', strokeWidth: 1.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const altitude = (
    <path d="M0 16 L 80 16" {...line} strokeWidth={1.1} strokeDasharray="3 3" fill="none" />
  );
  switch (kind) {
    case 'mug':
      return (
        <>
          <path d="M60 40 C 80 40, 80 74, 60 74" fill="none" {...line} strokeWidth={5} />
          <path d="M60 40 C 80 40, 80 74, 60 74" fill="none" stroke="var(--clay)" strokeWidth={2.4} strokeLinecap="round" />
          <path d="M14 18 L 62 18 L 60 90 Q 59 96, 52 96 L 24 96 Q 17 96, 16 90 Z" fill="var(--clay)" {...line} />
          <path d="M22 30 C 26 24, 30 36, 34 28" fill="none" {...line} strokeWidth={1} />
        </>
      );
    case 'table':
      return (
        <>
          <path d="M4 16 L 76 16 L 76 24 L 4 24 Z" fill="var(--clay)" {...line} />
          <path d="M12 24 L 14 96 M68 24 L 66 96 M12 52 L 68 52" fill="none" {...line} strokeWidth={2.4} />
        </>
      );
    case 'person':
      return (
        <>
          <circle cx="40" cy="26" r="9" fill="var(--bisque)" {...line} />
          <path d="M30 40 Q 40 34, 50 40 L 52 66 L 28 66 Z" fill="var(--clay)" {...line} />
          <path d="M34 66 L 33 96 M46 66 L 47 96 M30 42 L 24 64 M50 42 L 56 64" fill="none" {...line} strokeWidth={2.2} />
        </>
      );
    case 'giraffe':
      return (
        <>
          <path d="M14 70 L 13 96 M22 72 L 22 96 M40 72 L 40 96 M48 70 L 49 96" fill="none" {...line} strokeWidth={2.2} />
          <path d="M8 66 C 8 54, 20 52, 34 54 L 44 52 L 58 24 L 66 26 L 54 58 C 56 70, 50 74, 38 74 L 16 74 C 10 74, 8 70, 8 66 Z" fill="var(--ochre)" {...line} />
          <path d="M56 26 C 58 16, 72 16, 74 22 C 74 26, 66 28, 62 28 Z" fill="var(--ochre)" {...line} />
          <path d="M60 18 L 59 13 M64 17 L 64 12" fill="none" {...line} strokeWidth={1.2} />
          {[
            [18, 62],
            [28, 66],
            [36, 59],
            [46, 64],
            [54, 40],
            [58, 32],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} fill="var(--kiln)" />
          ))}
        </>
      );
    case 'house':
      return (
        <>
          <path d="M10 96 L 10 48 L 40 16 L 70 48 L 70 96 Z" fill="var(--bisque)" {...line} />
          <path d="M6 52 L 40 16 L 74 52" fill="none" stroke="var(--clay)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
          <rect x="32" y="72" width="14" height="24" fill="var(--clay)" {...line} />
          <rect x="18" y="56" width="10" height="10" fill="var(--ivory)" {...line} />
          <rect x="52" y="56" width="10" height="10" fill="var(--ivory)" {...line} />
        </>
      );
    case 'lighthouse':
      return (
        <>
          <path d="M28 96 L 33 32 L 47 32 L 52 96 Z" fill="var(--ivory)" {...line} />
          <path d="M31 58 L 49 58 L 50 70 L 30 70 Z M29 84 L 51 84 L 52 96 L 28 96 Z M32 40 L 48 40 L 48.6 48 L 31.4 48 Z" fill="var(--clay)" {...line} />
          <rect x="33" y="22" width="14" height="10" fill="var(--ochre)" {...line} />
          <path d="M31 22 L 40 15 L 49 22 Z" fill="var(--kiln)" {...line} />
        </>
      );
    case 'tower':
      return <path d="M28 96 L 36 50 L 38 30 L 40 16 L 42 30 L 44 50 L 52 96 Z M32 72 L 48 72 M36 50 L 44 50" fill="var(--bisque)" {...line} />;
    case 'mountain':
      return (
        <>
          <path d="M-8 96 L 18 44 L 26 54 L 40 16 L 54 46 L 62 38 L 84 96 Z" fill="var(--bisque)" {...line} />
          <path d="M33 34 L 40 16 L 47 32 L 43 30 L 40 34 L 36 31 Z" fill="var(--ivory)" stroke="var(--soot)" strokeWidth={1} strokeLinejoin="round" />
        </>
      );
    case 'plane':
      return (
        <>
          {altitude}
          <path d="M10 22 C 24 21, 36 20, 46 17" fill="none" stroke="var(--ivory)" strokeWidth={2.4} strokeLinecap="round" />
          <path d="M44 16 L 66 14 Q 72 14, 72 16 Q 72 18, 66 18 L 44 18 Z M54 15 L 50 6 L 55 6 L 61 15 Z M54 17 L 50 26 L 55 26 L 61 17 Z M45 16 L 42 10 L 46 10 L 49 16 Z" fill="var(--ivory)" {...line} strokeWidth={1.1} />
          <path d="M6 80 C 6 72, 16 70, 20 74 C 22 66, 36 66, 38 74 C 44 70, 52 74, 50 80 Z" fill="var(--ivory)" {...line} />
        </>
      );
    case 'space':
      return (
        <>
          <path d="M0 16 C 14 12, 26 20, 40 16 S 66 12, 80 16" fill="none" {...line} strokeWidth={1.1} strokeDasharray="3 3" />
          {[
            [12, 6],
            [34, 4],
            [58, 8],
            [70, 2],
            [22, 34],
            [64, 40],
          ].map(([x, y]) => (
            <path key={`${x}-${y}`} d={`M${x} ${y - 3} L ${x} ${y + 3} M${x - 3} ${y} L ${x + 3} ${y}`} {...line} strokeWidth={1} />
          ))}
          <path d="M-6 96 Q 40 76, 86 96 Z" fill="var(--glaze)" {...line} />
        </>
      );
    case 'station':
      return (
        <>
          {altitude}
          <rect x="34" y="11" width="12" height="10" rx="2" fill="var(--ivory)" {...line} strokeWidth={1.1} />
          <path d="M14 9 L 30 9 L 30 23 L 14 23 Z M50 9 L 66 9 L 66 23 L 50 23 Z" fill="var(--ochre)" {...line} strokeWidth={1.1} />
          <path d="M30 16 L 34 16 M46 16 L 50 16 M22 9 L 22 23 M58 9 L 58 23" fill="none" {...line} strokeWidth={1} />
          <path d="M-6 96 Q 40 76, 86 96 Z" fill="var(--glaze)" {...line} />
        </>
      );
    default:
      return null;
  }
}

/** A stack of paper next to something of about the same height: tokens, printed. */
export function PaperStack({ ratio, kind, books = 1, size, style }: { ratio: number; kind: LandmarkKind; books?: number; size: string; style?: React.CSSProperties }) {
  const reduced = useReducedMotion();
  const f = useId().replace(/:/g, '');
  const onlyBooks = kind === 'books';
  // ratio = stack height / landmark height, drawn between 0.15 and 1.15 of the landmark.
  const h = onlyBooks ? Math.min(8, Math.max(1, books)) * 9 : Math.max(0.15, Math.min(1.15, ratio)) * 80;
  const sheets = onlyBooks ? Math.min(8, Math.max(1, books)) : 16;
  const x = onlyBooks ? 38 : 86;
  const w = onlyBooks ? 44 : 24;
  return (
    <svg viewBox="0 0 120 100" style={{ width: size, height: `calc(${size} * 100 / 120)`, overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <Wobble id={f} />
      </defs>
      <g filter={`url(#${f})`}>
        <LandmarkGlyph kind={kind} />
        <path d="M-4 96 L 124 96" stroke="var(--soot)" strokeWidth={1.4} {...ink} />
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
              <rect x={x + skew * (onlyBooks ? 2 : 1)} y={y} width={w} height={h / sheets - 0.6} rx={0.8} fill={onlyBooks ? (i % 2 ? 'var(--clay)' : 'var(--kiln)') : i % 2 ? 'var(--ivory)' : 'var(--bisque)'} stroke="var(--soot)" strokeWidth={0.8} />
            </motion.g>
          );
        })}
      </g>
    </svg>
  );
}

/** Nodes joined by soft curves: tools as a little constellation, sized by use. */
/** Labels sit on a halo of the ground colour so a passing curve never touches them. */
export function Constellation({ items, size, halo = 'var(--glaze)', style }: { items: { name: string; count: number }[]; size: string; halo?: string; style?: React.CSSProperties }) {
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
          <text key={t.name} x={x} y={y + r + 6} textAnchor="middle" fontSize="5.6" fill="var(--soot)" fontFamily="var(--sans)" fontWeight={500} stroke={halo} strokeWidth={2.4} strokeLinejoin="round" paintOrder="stroke">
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

/**
 * A thrown pot glazed in bands, one per language, band height from its share
 * of edits (the biggest at the foot). Drawn in ink like the other pieces.
 */
export function Pot({ bands, size, style }: { bands: { key: string; share: number; color: string }[]; size: string; style?: React.CSSProperties }) {
  const reduced = useReducedMotion();
  const f = useId().replace(/:/g, '');
  const clip = `${f}-clip`;
  const body = 'M38 14 C 38 22, 34 26, 26 34 C 12 48, 10 72, 20 90 C 26 101, 36 106, 50 106 C 64 106, 74 101, 80 90 C 90 72, 88 48, 74 34 C 66 26, 62 22, 62 14 Z';
  const top = 16;
  const bottom = 106;
  const total = bands.reduce((a, b) => a + b.share, 0) || 1;
  let y = bottom;
  const rects = bands.map((b) => {
    const h = ((bottom - top) * b.share) / total;
    y -= h;
    return { ...b, y, h };
  });
  return (
    <svg viewBox="0 0 100 120" style={{ width: size, height: `calc(${size} * 1.2)`, overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <Wobble id={f} />
        <clipPath id={clip}>
          <path d={body} />
        </clipPath>
      </defs>
      <g filter={`url(#${f})`}>
        <ellipse cx="50" cy="110" rx="34" ry="4" fill="var(--soot)" opacity={0.18} />
        <g clipPath={`url(#${clip})`}>
          <rect x="0" y="0" width="100" height="120" fill="var(--bisque)" />
          {rects.map((r, i) => (
            <motion.rect
              key={r.key}
              x="0"
              y={r.y}
              width="100"
              height={r.h + 0.4}
              fill={r.color}
              style={{ originX: '50px', originY: `${bottom}px`, transformBox: 'view-box' }}
              initial={reduced ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ type: 'spring', stiffness: 70, damping: 16, delay: 0.6 + i * 0.12 }}
            />
          ))}
          {rects.slice(0, -1).map((r) => (
            <path key={`${r.key}-line`} d={`M0 ${r.y} C 30 ${r.y - 1.5}, 70 ${r.y + 1.5}, 100 ${r.y}`} stroke="var(--soot)" strokeWidth={0.8} fill="none" opacity={0.5} />
          ))}
        </g>
        <path d={body} fill="none" stroke="var(--soot)" strokeWidth={1.8} strokeLinejoin="round" />
        <ellipse cx="50" cy="14" rx="13" ry="3.4" fill="var(--soot)" stroke="var(--soot)" strokeWidth={1.4} />
        <path d="M30 46 C 26 56, 26 66, 29 74" stroke="var(--ivory)" strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.7} />
      </g>
    </svg>
  );
}
