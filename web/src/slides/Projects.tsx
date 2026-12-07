import { motion, useReducedMotion } from 'motion/react';
import { Reveal } from '../components/Reveal';
import type { Stats } from '../types';

const SLAB_COLORS = ['var(--clay)', 'var(--ochre)', 'var(--glaze)', 'var(--moss)', 'var(--kiln)'];
export const maskedName = (i: number) => `Project ${String.fromCharCode(65 + i)}`;

/** Projects worth listing: the home folder and unknown cwd are not projects. */
export const topProjects = (stats: Stats) => stats.projects.filter((p) => p.name !== '~' && p.name !== 'Unknown').slice(0, 5);

export function Projects({ stats, hideNames, onToggleNames }: { stats: Stats; hideNames: boolean; onToggleNames: () => void }) {
  const reduced = useReducedMotion();
  const list = topProjects(stats);
  const max = Math.max(1, ...list.map((p) => p.hours));
  const allHours = stats.projects.reduce((a, p) => a + p.hours, 0);
  const share = list[0] ? Math.round((list[0].hours / Math.max(0.1, allHours)) * 100) : 0;
  return (
    <>
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)' }}>
        Where the hours went
      </Reveal>
      <Reveal as="h2" className="headline" delay={0.3} style={{ marginTop: 'calc(var(--u) * 3)' }}>
        Your top <em>projects</em>
      </Reveal>

      <ol style={{ listStyle: 'none', margin: 'calc(var(--u) * 9) 0 0', padding: 0, display: 'grid', gap: 'calc(var(--u) * 4.4)' }}>
        {list.map((p, i) => (
          <Reveal as="li" key={p.name} delay={0.6 + (list.length - 1 - i) * 0.18} y={20}>
            <div style={{ display: 'grid', gridTemplateColumns: 'calc(var(--u) * 11) 1fr auto', alignItems: 'baseline', columnGap: 'calc(var(--u) * 2)' }}>
              <span
                style={{
                  fontFamily: 'var(--serif)',
                  fontStyle: 'italic',
                  fontVariationSettings: "'opsz' 144, 'SOFT' 100, 'WONK' 1",
                  fontSize: i === 0 ? 'calc(var(--u) * 13)' : 'calc(var(--u) * 9)',
                  lineHeight: 0.8,
                  color: i === 0 ? 'var(--clay)' : 'inherit',
                }}
              >
                {i + 1}
              </span>
              <span
                style={{
                  fontSize: i === 0 ? 'calc(var(--u) * 6.4)' : 'calc(var(--u) * 5)',
                  fontWeight: i === 0 ? 600 : 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  letterSpacing: '-0.01em',
                }}
              >
                {hideNames ? maskedName(i) : p.name}
              </span>
              <span className="mono" style={{ fontSize: 'calc(var(--u) * 3.6)', opacity: 0.75 }}>
                {Math.round(p.hours)} h
              </span>
            </div>
            <motion.div
              style={{
                height: i === 0 ? 'calc(var(--u) * 3.4)' : 'calc(var(--u) * 2.2)',
                marginTop: 'calc(var(--u) * 1.6)',
                marginLeft: 'calc(var(--u) * 13)',
                borderRadius: 99,
                background: SLAB_COLORS[i],
                transformOrigin: 'left center',
                width: `calc((100% - var(--u) * 13) * ${Math.max(0.04, p.hours / max)})`,
              }}
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ type: 'spring', stiffness: 90, damping: 20, delay: 0.9 + (list.length - 1 - i) * 0.18 }}
            />
          </Reveal>
        ))}
      </ol>

      <div style={{ flex: 1 }} />
      <Reveal delay={2} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'calc(var(--u) * 3)' }}>
        <p className="aside" style={{ margin: 0, maxWidth: '58%', fontSize: 'calc(var(--u) * 4.2)' }}>
          {list[0] ? `${share}% of your project time went to the first one.` : 'No projects yet.'}
        </p>
        <button type="button" className={`pill interactive${hideNames ? '' : ' ghost'}`} onClick={onToggleNames} aria-pressed={hideNames}>
          {hideNames ? 'Show names' : 'Hide names'}
        </button>
      </Reveal>
    </>
  );
}
