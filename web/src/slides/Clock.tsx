import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/still';
import { Reveal } from '../components/Reveal';
import { WEEKDAYS, hourLabel } from '../data';
import type { Stats } from '../types';

function nightLine(pct: number) {
  if (pct >= 30) return `${pct}% of it after 10 pm. The lamp stays on.`;
  if (pct >= 12) return `${pct}% after 10 pm. Some ideas only arrive late.`;
  return `Only ${pct}% after 10 pm. A daylight thinker.`;
}

/** The sundial: 24 petals, one per hour, length from activity. Midnight at the top. */
function Sundial({ byHour, peak }: { byHour: number[]; peak: number }) {
  const reduced = useReducedMotion();
  const max = Math.max(1, ...byHour);
  return (
    <svg viewBox="0 0 200 200" style={{ width: '100%', height: '100%', overflow: 'visible' }} aria-hidden="true">
      <circle cx="100" cy="100" r="22" fill="none" stroke="var(--bisque)" strokeOpacity="0.25" strokeWidth="1" />
      {byHour.map((v, h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
        const r0 = 26;
        const r1 = r0 + 4 + Math.sqrt(v / max) * 66;
        const isPeak = h === peak;
        return (
          <motion.line
            key={h}
            x1={100 + Math.cos(a) * r0}
            y1={100 + Math.sin(a) * r0}
            x2={100 + Math.cos(a) * r1}
            y2={100 + Math.sin(a) * r1}
            stroke={isPeak ? 'var(--ochre)' : h >= 22 || h < 5 ? 'var(--glaze)' : 'var(--clay)'}
            strokeWidth={isPeak ? 9 : 6.5}
            strokeLinecap="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ type: 'spring', stiffness: 80, damping: 16, delay: 0.5 + ((h + 24 - 6) % 24) * 0.035 }}
          />
        );
      })}
      {[0, 6, 12, 18].map((h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
        return (
          <text
            key={h}
            x={100 + Math.cos(a) * 12}
            y={100 + Math.sin(a) * 12 + 2.2}
            textAnchor="middle"
            fontSize="6.5"
            fill="var(--bisque)"
            opacity="0.7"
            fontFamily="var(--mono)"
          >
            {h}
          </text>
        );
      })}
    </svg>
  );
}

/** Shown only when there is hourly data (peakHour and peakWeekday are set). */
export function Clock({ stats }: { stats: Stats }) {
  const a = stats.activity;
  const peak = a.peakHour ?? 0;
  const weekday = a.peakWeekday ?? 0;
  const heatMax = Math.max(1, ...a.heatmap.flat());
  return (
    <>
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)', color: 'var(--ochre)' }}>
        Your golden hour
      </Reveal>
      <Reveal as="h2" className="headline" delay={0.3} style={{ marginTop: 'calc(var(--u) * 3)' }}>
        You peak at <em style={{ color: 'var(--ochre)' }}>{hourLabel(peak)}</em>, mostly on {WEEKDAYS[weekday]}s.
      </Reveal>

      <div style={{ width: 'calc(var(--u) * 74)', height: 'calc(var(--u) * 74)', margin: 'calc(var(--u) * 6) auto 0' }}>
        <Sundial byHour={a.byHour} peak={peak} />
      </div>

      <div style={{ flex: 1 }} />
      {/* Capped at the story's content width so wider export pages keep the dots small. */}
      <Reveal delay={1.6} style={{ width: '100%', maxWidth: 'calc(var(--u) * 84)', alignSelf: 'center' }}>
        <div
          style={{ display: 'grid', gridTemplateColumns: 'repeat(24, 1fr)', gap: 'calc(var(--u) * 0.6)' }}
          role="img"
          title="One row per weekday, Monday on top"
          aria-label="Activity by weekday and hour, one row per weekday, Monday on top"
        >
          {a.heatmap.flatMap((row, d) =>
            row.map((v, h) => (
              <span
                key={`${d}-${h}`}
                style={{
                  aspectRatio: '1',
                  borderRadius: '50%',
                  background: v ? 'var(--clay)' : 'color-mix(in srgb, var(--bisque) 14%, transparent)',
                  opacity: v ? 0.25 + 0.75 * Math.sqrt(v / heatMax) : 1,
                }}
              />
            )),
          )}
        </div>
        <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'calc(var(--u) * 2.8)', opacity: 0.6, marginTop: 'calc(var(--u) * 1.6)' }}>
          <span>midnight</span>
          <span>noon</span>
          <span>11 pm</span>
        </div>
        <p className="aside" style={{ margin: 'calc(var(--u) * 5) 0 0', color: 'var(--glaze)' }}>
          {nightLine(a.nightOwlPct)}
        </p>
      </Reveal>
    </>
  );
}
