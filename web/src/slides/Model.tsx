import { Bars } from '../components/Bars';
import { Ember } from '../components/Ember';
import { Filler } from '../components/Filler';
import { Reveal } from '../components/Reveal';
import type { Stats } from '../types';

export const MODEL_COLORS = ['var(--clay)', 'var(--ochre)', 'var(--glaze)', 'var(--bisque)', 'color-mix(in srgb, var(--moss) 45%, var(--bisque))'];
const RAYS = 18;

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

export function Model({ stats, paused }: { stats: Stats; paused: boolean }) {
  const model = stats.favourite.model;
  const { rays, colors, list } = modelRays(stats.models);
  const [name, ...rest] = (model?.label ?? 'Claude').split(' ');
  const version = rest.join(' ');
  // The runners-up, each in the colour of its rays.
  const others = list.slice(1, MODEL_COLORS.length).map((m, i) => ({ key: m.id, label: m.label, pct: m.share, color: MODEL_COLORS[i + 1] }));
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
            fontSize: 'calc(var(--u) * 26)',
            lineHeight: 0.86,
            letterSpacing: '-0.04em',
          }}
        >
          {name}
          {version && (
            <>
              <br />
              <em style={{ fontVariationSettings: "'opsz' 144, 'SOFT' 100, 'WONK' 1", color: 'var(--ochre)' }}>{version}</em>
            </>
          )}
        </p>
      </Reveal>
      <Reveal as="p" className="aside" delay={0.8} style={{ position: 'relative', margin: 'calc(var(--u) * 5) 0 0', maxWidth: '70%' }}>
        {model ? `${model.share}% of everything Claude wrote for you.` : ''}
      </Reveal>

      <Filler min="calc(var(--u) * 16)">
        <Ember rays={rays} colors={colors} color="var(--clay)" size="86%" weight={5.6} paused={paused} seed={11} />
      </Filler>

      {others.length > 0 && (
        <Reveal delay={1.2} style={{ position: 'relative' }}>
          <p className="body" style={{ fontSize: 'calc(var(--u) * 3.6)', opacity: 0.75, marginBottom: 'calc(var(--u) * 2.6)' }}>
            And the rest of the bench
          </p>
          <Bars rows={others} delay={1.4} track="color-mix(in srgb, var(--ivory) 14%, transparent)" />
        </Reveal>
      )}
    </>
  );
}
