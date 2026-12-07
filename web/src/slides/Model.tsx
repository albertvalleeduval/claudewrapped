import { motion, useReducedMotion } from 'motion/react';
import { Ember } from '../components/Ember';
import { Filler } from '../components/Filler';
import { Reveal } from '../components/Reveal';
import type { Stats } from '../types';

export const MODEL_COLORS = ['var(--clay)', 'var(--ochre)', 'var(--glaze)', 'var(--bisque)', 'var(--moss)'];
const RAYS = 24;

/** Rays shared out between models by largest remainder, so the ember is the model split. */
function modelRays(models: Stats['models']) {
  const list = models.filter((m) => m.share > 0).slice(0, MODEL_COLORS.length);
  const total = list.reduce((a, m) => a + m.share, 0) || 1;
  const exact = list.map((m) => (m.share / total) * RAYS);
  const counts = exact.map(Math.floor);
  let left = RAYS - counts.reduce((a, b) => a + b, 0);
  exact
    .map((e, i) => [e - Math.floor(e), i] as const)
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left-- > 0) counts[i]++;
    });
  const rays: number[] = [];
  const colors: string[] = [];
  counts.forEach((n, i) => {
    for (let k = 0; k < n; k++) {
      rays.push(0.55 + 0.45 * Math.sin(((k + 1) / (n + 1)) * Math.PI));
      colors.push(MODEL_COLORS[i]);
    }
  });
  return { rays, colors, list };
}

const EFFORT_ORDER = ['low', 'medium', 'high', 'xhigh', 'max'];

export function Model({ stats, paused }: { stats: Stats; paused: boolean }) {
  const reduced = useReducedMotion();
  const fav = stats.favourite;
  const model = fav.model;
  const { rays, colors, list } = modelRays(stats.models);
  const [name, version] = (model?.label ?? 'Claude').split(' ');
  const topEffort = fav.effort[0];
  const topPerm = fav.permissionModes[0];
  const efforts = EFFORT_ORDER.map((level) => fav.effort.find((e) => e.level === level)).filter(Boolean) as Stats['favourite']['effort'];
  return (
    <>
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)', color: 'var(--ochre)', position: 'relative' }}>
        Your model of the year
      </Reveal>
      <Reveal delay={0.35} style={{ position: 'relative', marginTop: 'calc(var(--u) * 4)' }}>
        <p
          style={{
            margin: 0,
            fontFamily: 'var(--serif)',
            fontWeight: 560,
            fontVariationSettings: "'opsz' 144, 'SOFT' 60",
            fontSize: 'calc(var(--u) * 24)',
            lineHeight: 0.86,
            letterSpacing: '-0.04em',
          }}
        >
          {name}
          <br />
          <em style={{ fontVariationSettings: "'opsz' 144, 'SOFT' 100, 'WONK' 1", color: 'var(--ochre)' }}>{version}</em>
        </p>
      </Reveal>
      <Reveal as="p" className="aside" delay={0.8} style={{ position: 'relative', margin: 'calc(var(--u) * 5) 0 0', maxWidth: '62%' }}>
        {model ? `${model.share}% of everything Claude wrote for you.` : ''}
      </Reveal>

      <Filler align="flex-end" min="calc(var(--u) * 22)">
        <Ember rays={rays} colors={colors} color="var(--clay)" core="var(--ivory)" size="80%" weight={4.2} paused={paused} seed={11} />
      </Filler>

      <Reveal delay={1.2} style={{ position: 'relative' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'calc(var(--u) * 1.6) calc(var(--u) * 4)', fontSize: 'calc(var(--u) * 3.4)', marginBottom: 'calc(var(--u) * 4)', marginTop: 'calc(var(--u) * 2)' }}>
          {list.map((m, i) => (
            <span key={m.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 'calc(var(--u) * 1.4)' }}>
              <i style={{ width: 'calc(var(--u) * 3)', height: 'calc(var(--u) * 0.9)', borderRadius: 99, background: MODEL_COLORS[i], display: 'inline-block' }} />
              {m.label} <span style={{ opacity: 0.6 }}>{m.share}%</span>
            </span>
          ))}
        </div>
      </Reveal>

      {topEffort && (
        <Reveal delay={1.5} style={{ position: 'relative', borderTop: '1.5px solid color-mix(in srgb, var(--ivory) 30%, transparent)', padding: 'calc(var(--u) * 3.4) 0' }}>
          <p className="body" style={{ fontSize: 'calc(var(--u) * 4.6)' }}>
            Thinking effort: mostly <strong style={{ fontWeight: 600 }}>{topEffort.level}</strong>
          </p>
          <div style={{ display: 'flex', gap: 'calc(var(--u) * 1)', marginTop: 'calc(var(--u) * 2.4)', alignItems: 'flex-end', height: 'calc(var(--u) * 9)' }}>
            {efforts.map((e, i) => (
              <div key={e.level} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'calc(var(--u) * 1)', height: '100%', justifyContent: 'flex-end' }}>
                <motion.div
                  style={{ width: '100%', borderRadius: 'calc(var(--u) * 1)', background: e.level === topEffort.level ? 'var(--ochre)' : 'color-mix(in srgb, var(--ivory) 30%, transparent)', height: `${Math.max(6, e.share)}%`, transformOrigin: 'bottom' }}
                  initial={reduced ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ type: 'spring', stiffness: 120, damping: 18, delay: 1.7 + i * 0.08 }}
                />
                <span className="mono" style={{ fontSize: 'calc(var(--u) * 2.6)', opacity: 0.75 }}>
                  {e.level} {e.share}%
                </span>
              </div>
            ))}
          </div>
        </Reveal>
      )}
      {topPerm && (
        <Reveal delay={1.8} style={{ position: 'relative', borderTop: '1.5px solid color-mix(in srgb, var(--ivory) 30%, transparent)', paddingTop: 'calc(var(--u) * 3.4)' }}>
          <p className="body" style={{ fontSize: 'calc(var(--u) * 4.6)' }}>
            Permissions: <strong style={{ fontWeight: 600 }}>{topPerm.label}</strong> in {topPerm.share}% of sessions
            {fav.fastSharePct > 0 && <span style={{ opacity: 0.7 }}>, fast mode on {fav.fastSharePct}% of replies</span>}.
          </p>
        </Reveal>
      )}
    </>
  );
}
