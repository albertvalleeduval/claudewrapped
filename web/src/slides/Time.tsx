import { YearGrid, Num } from '../components/Charts';
import { CountUp } from '../components/CountUp';
import { Filler } from '../components/Filler';
import { Butterfly } from '../components/Illustrations';
import { Reveal, Scribble } from '../components/Reveal';
import { coverageLine, fmt, shortDate } from '../data';
import type { Stats } from '../types';

function comparison(hours: number) {
  const films = Math.round(hours / 2);
  if (films >= 2) return `about ${fmt(films)} feature films, back to back`;
  return 'a long film, with a sequel';
}

export function Time({ stats, paused }: { stats: Stats; paused: boolean }) {
  const t = stats.totals;
  const year = stats.year === 'all' ? new Date(stats.generatedAt).getFullYear() : stats.year;
  const values = Object.fromEntries(stats.daily.map((d) => [d.date, d.messages]));
  const ledger: [string, React.ReactNode][] = [
    ['Active days', <Num key="a" n={fmt(t.activeDays)} />],
    ['Longest streak', <Num key="s" n={fmt(t.longestStreak.days)} unit="days in a row" />],
    ['Best day', t.bestDay ? <span key="b">{shortDate(t.bestDay.date)} <span style={{ opacity: 0.7 }}>· {Math.round(t.bestDay.hours)} h</span></span> : '–'],
  ];
  return (
    <>
      <div
        style={{
          position: 'absolute',
          right: 'calc(var(--u) * -30)',
          top: 'calc(var(--u) * 20)',
          width: 'calc(var(--u) * 64)',
          height: 'calc(var(--u) * 64)',
          borderRadius: '50%',
          background: 'var(--ochre)',
        }}
      />
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)', position: 'relative' }}>
        This year you spent
      </Reveal>
      <div style={{ position: 'relative', marginTop: 'calc(var(--u) * 5)' }}>
        <CountUp to={Math.round(t.hours)} className="giant" delay={0.4} />
      </div>
      <Reveal as="h2" className="headline" delay={0.7} style={{ marginTop: 'calc(var(--u) * 3)', position: 'relative' }}>
        hours <em>with Claude.</em>
      </Reveal>
      <Reveal delay={1.3} style={{ display: 'flex', alignItems: 'flex-end', gap: 'calc(var(--u) * 2)', marginTop: 'calc(var(--u) * 5)' }}>
        <Scribble color="var(--soot)" delay={1.5} />
        <p className="aside" style={{ margin: 0, maxWidth: '70%' }}>
          {comparison(t.hours)}
        </p>
      </Reveal>

      <Filler align="flex-end">
        <Butterfly size="72%" wing="var(--ochre)" wing2="var(--ivory)" paused={paused} />
      </Filler>

      <Reveal delay={1.7}>
        {ledger.map(([k, v]) => (
          <div
            key={k}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: 'calc(var(--u) * 2.1) 0',
              borderTop: '1.5px solid color-mix(in srgb, var(--soot) 35%, transparent)',
              fontSize: 'calc(var(--u) * 4.1)',
            }}
          >
            <span>{k}</span>
            <span style={{ fontWeight: 500 }}>{v}</span>
          </div>
        ))}
      </Reveal>
      <Reveal delay={2} style={{ marginTop: 'calc(var(--u) * 4)' }}>
        <YearGrid
          year={year}
          values={values}
          colors={['color-mix(in srgb, var(--soot) 30%, var(--clay))', 'color-mix(in srgb, var(--soot) 55%, var(--clay))', 'color-mix(in srgb, var(--soot) 78%, var(--clay))', 'var(--soot)']}
          empty="color-mix(in srgb, var(--soot) 10%, var(--clay))"
          highlight={t.bestDay?.date}
          highlightColor="var(--ivory)"
        />
        <p className="mono" style={{ margin: 'calc(var(--u) * 2.4) 0 0', fontSize: 'calc(var(--u) * 2.7)', lineHeight: 1.45, opacity: 0.75 }}>
          {coverageLine(stats.coverage)}
          {stats.coverage.cleanupTip && ' Claude Code deletes old logs: set cleanupPeriodDays to 365 to keep the whole year.'}
        </p>
      </Reveal>
    </>
  );
}
