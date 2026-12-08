import { motion } from 'motion/react';
import { useReducedMotion } from '../lib/still';
import { Num } from '../components/Charts';
import { Sprig } from '../components/Illustrations';
import { Reveal } from '../components/Reveal';
import { WEEKDAYS, fmt, monthName } from '../data';
import { duration } from '../lib/format';
import type { Stats } from '../types';

const SLAB_COLORS = ['var(--clay)', 'var(--ochre)', 'var(--glaze)', 'var(--moss)', 'var(--kiln)'];
export const maskedName = (i: number) => `Project ${String.fromCharCode(65 + i)}`;

/** Projects worth listing: the home folder and unknown folders are not projects. */
export const topProjects = (stats: Stats) => stats.projects.filter((p) => p.name !== '~' && p.name !== 'Unknown').slice(0, 5);

export function Projects({ stats, hideNames, onToggleNames }: { stats: Stats; hideNames: boolean; onToggleNames: () => void }) {
  const reduced = useReducedMotion();
  const list = topProjects(stats);
  const max = Math.max(1, ...list.map((p) => p.hours));
  const c = stats.commits;
  const year = stats.year === 'all' ? new Date(stats.generatedAt).getFullYear() : stats.year;
  const leaves = Array.from({ length: 12 }, (_, i) => c?.byMonth.find((m) => m.month === `${year}-${String(i + 1).padStart(2, '0')}`)?.commits ?? 0);
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 'calc(var(--u) * 6)' }}>
        <Reveal as="p" className="kicker" delay={0.1}>
          Where the hours went
        </Reveal>
        <Reveal delay={0.6}>
          <NamesLink hideNames={hideNames} onToggle={onToggleNames} />
        </Reveal>
      </div>
      <Reveal as="h2" className="headline" delay={0.3} style={{ marginTop: 'calc(var(--u) * 3)' }}>
        Your top <em>projects</em>
      </Reveal>

      <ol style={{ listStyle: 'none', margin: 'calc(var(--u) * 4.5) 0 calc(var(--u) * 3.5)', padding: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', gap: 'calc(var(--u) * 1.6)', flex: 1, maxHeight: 'calc(var(--u) * 90)' }}>
        {list.map((p, i) => (
          <Reveal as="li" key={p.name} delay={0.5 + (list.length - 1 - i) * 0.14} y={16}>
            <div style={{ display: 'grid', gridTemplateColumns: 'calc(var(--u) * 8) 1fr auto', alignItems: 'baseline', columnGap: 'calc(var(--u) * 2)' }}>
              <span
                style={{
                  fontFamily: 'var(--serif)',
                  fontStyle: 'italic',
                  fontVariationSettings: "'opsz' 144, 'SOFT' 100, 'WONK' 1",
                  fontSize: i === 0 ? 'calc(var(--u) * 8.4)' : 'calc(var(--u) * 6.2)',
                  lineHeight: 0.8,
                  color: i === 0 ? 'var(--clay)' : 'inherit',
                }}
              >
                {i + 1}
              </span>
              <span style={{ fontSize: i === 0 ? 'calc(var(--u) * 5.2)' : 'calc(var(--u) * 4.2)', fontWeight: i === 0 ? 600 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {hideNames ? maskedName(i) : p.name}
              </span>
              <span style={{ fontSize: 'calc(var(--u) * 3.4)', opacity: 0.75 }}>
                <Num n={fmt(duration(p.hours).n)} unit={duration(p.hours).short} />
              </span>
            </div>
            <motion.div
              style={{
                height: i === 0 ? 'calc(var(--u) * 2.6)' : 'calc(var(--u) * 1.6)',
                marginTop: 'calc(var(--u) * 1.2)',
                marginLeft: 'calc(var(--u) * 10)',
                borderRadius: 99,
                background: SLAB_COLORS[i],
                transformOrigin: 'left center',
                width: `calc((100% - var(--u) * 10) * ${Math.max(0.04, p.hours / max)})`,
              }}
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ type: 'spring', stiffness: 90, damping: 20, delay: 0.8 + (list.length - 1 - i) * 0.14 }}
            />
          </Reveal>
        ))}
      </ol>

      {c && (
        <Reveal delay={1.5} style={{ position: 'relative', display: 'flex', gap: 'calc(var(--u) * 3)', alignItems: 'flex-end', borderTop: '1.5px solid color-mix(in srgb, var(--soot) 25%, transparent)', paddingTop: 'calc(var(--u) * 3)' }}>
          <div style={{ flex: 1 }}>
            <p className="kicker" style={{ fontSize: 'calc(var(--u) * 3.6)', opacity: 0.75 }}>
              {stats.year === 'all' ? 'Your commits' : 'Your commits this year'}
            </p>
            <p style={{ margin: 'calc(var(--u) * 1) 0 0', fontFamily: 'var(--serif)', fontWeight: 600, fontSize: 'calc(var(--u) * 12.5)', lineHeight: 0.95, letterSpacing: '-0.03em' }}>{fmt(c.total)}</p>
            <p className="body" style={{ fontSize: 'calc(var(--u) * 3.7)', marginTop: 'calc(var(--u) * 1.6)' }}>
              Busiest in {monthName(c.bestMonth.month)}{stats.year === 'all' && ` ${c.bestMonth.month.slice(0, 4)}`}, mostly on {WEEKDAYS[c.bestWeekday]}s.{' '}
              {c.coAuthoredWithClaude > 0 && (
                <span className="aside" style={{ fontSize: '1.08em' }}>
                  {Math.round((c.coAuthoredWithClaude / c.total) * 100)}% signed with Claude.
                </span>
              )}
            </p>
          </div>
          <Sprig values={leaves} size="calc(var(--u) * 11)" style={{ marginRight: 'calc(var(--u) * 2)', marginBottom: 'calc(var(--u) * -2)' }} />
        </Reveal>
      )}
    </>
  );
}

/** A quiet text link: small, underlined, never competing with the title. */
export function NamesLink({ hideNames, onToggle, style }: { hideNames: boolean; onToggle: () => void; style?: React.CSSProperties }) {
  return (
    <button type="button" className="text-link interactive" onClick={onToggle} aria-pressed={hideNames} style={style}>
      {hideNames ? 'show names' : 'hide names'}
    </button>
  );
}
