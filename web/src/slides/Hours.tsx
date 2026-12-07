import { CountUp } from '../components/CountUp';
import { Reveal, Scribble } from '../components/Reveal';
import { fmt } from '../data';
import type { Stats } from '../types';

function comparison(hours: number) {
  const films = Math.round(hours / 2);
  if (films >= 2) return `about ${fmt(films)} feature films, back to back`;
  return 'a long film, with a sequel';
}

export function Hours({ stats }: { stats: Stats }) {
  const t = stats.totals;
  const hours = Math.round(t.hours);
  const ledger: [string, string][] = [
    ['Sessions', fmt(t.sessions)],
    ['Active days', fmt(t.activeDays)],
    ['Longest streak', `${t.longestStreak.days} days`],
  ];
  return (
    <>
      <div
        style={{
          position: 'absolute',
          right: 'calc(var(--u) * -38)',
          bottom: 'calc(var(--u) * -38)',
          width: 'calc(var(--u) * 100)',
          height: 'calc(var(--u) * 100)',
          borderRadius: '50%',
          background: 'var(--ochre)',
        }}
      />
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)' }}>
        This year you spent
      </Reveal>
      <div style={{ position: 'relative', marginTop: 'calc(var(--u) * 6)' }}>
        <CountUp to={hours} className="giant" delay={0.4} />
      </div>
      <Reveal as="h2" className="headline" delay={0.7} style={{ marginTop: 'calc(var(--u) * 3)' }}>
        hours <em>with Claude.</em>
      </Reveal>
      <Reveal delay={1.4} style={{ display: 'flex', alignItems: 'flex-end', gap: 'calc(var(--u) * 2)', marginTop: 'calc(var(--u) * 7)' }}>
        <Scribble color="var(--soot)" delay={1.6} />
        <p className="aside" style={{ margin: 0, maxWidth: '70%' }}>
          {comparison(t.hours)}
        </p>
      </Reveal>
      <div style={{ flex: 1 }} />
      <Reveal delay={2} style={{ position: 'relative' }}>
        {ledger.map(([k, v]) => (
          <div
            key={k}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: 'calc(var(--u) * 2.4) 0',
              borderTop: '1.5px solid color-mix(in srgb, var(--soot) 35%, transparent)',
              fontSize: 'calc(var(--u) * 4.2)',
            }}
          >
            <span>{k}</span>
            <span className="mono" style={{ fontWeight: 500 }}>
              {v}
            </span>
          </div>
        ))}
      </Reveal>
    </>
  );
}
