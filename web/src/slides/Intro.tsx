import { Ember, raysFromStats } from '../components/Ember';
import { Reveal } from '../components/Reveal';
import type { Stats } from '../types';

export function Intro({ stats, paused, cta = 'tap to begin →' }: { stats: Stats; paused: boolean; cta?: string }) {
  const year = stats.year === 'all' ? 'All time' : stats.year;
  return (
    <>
      {/* Kiln arc: the mouth of the kiln, bleeding off the bottom edge. */}
      <div
        style={{
          position: 'absolute',
          left: '-30%',
          right: '-30%',
          bottom: 'calc(var(--u) * -112)',
          height: 'calc(var(--u) * 160)',
          borderRadius: '50%',
          background: 'var(--kiln)',
        }}
      />
      <Ember
        rays={raysFromStats(stats)}
        size="calc(var(--u) * 84)"
        color="var(--clay)"
        paused={paused}
        weight={7}
        style={{ position: 'absolute', right: 'calc(var(--u) * -14)', bottom: 'calc(var(--u) * 34)' }}
      />
      <div style={{ position: 'relative', marginTop: 'calc(var(--u) * 6)' }}>
        <Reveal as="p" className="kicker" delay={0.1} style={{ color: 'var(--clay)' }}>
          Your {year}, unwrapped
        </Reveal>
        <Reveal as="h1" className="headline" delay={0.3} style={{ marginTop: 'calc(var(--u) * 4)', fontSize: 'calc(var(--u) * 13)' }}>
          A year of thinking out loud, <em>with Claude.</em>
        </Reveal>
      </div>
      <div style={{ flex: 1 }} />
      <Reveal delay={1.1} style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 'calc(var(--u) * 4)' }}>
        <p className="body" style={{ maxWidth: '68%', color: 'var(--bisque)' }}>
          Counted on this machine from your local logs. Nothing was sent anywhere.
        </p>
        <p className="aside" style={{ margin: 0, color: 'var(--ochre)', whiteSpace: 'nowrap' }}>
          {cta}
        </p>
      </Reveal>
      {stats.demo && <DemoBadge />}
    </>
  );
}

export function DemoBadge() {
  return (
    <p
      className="mono"
      style={{
        position: 'absolute',
        top: 'calc(var(--u) * 16)',
        right: 'calc(var(--u) * 8)',
        margin: 0,
        fontSize: 'calc(var(--u) * 2.8)',
        opacity: 0.6,
      }}
    >
      demo data
    </p>
  );
}
