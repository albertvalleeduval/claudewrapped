import { YearGrid, Num } from '../components/Charts';
import { CountUp } from '../components/CountUp';
import { Filler } from '../components/Filler';
import { Butterfly } from '../components/Illustrations';
import { Reveal } from '../components/Reveal';
import { fmt, shortDate } from '../data';
import { duration, timeSpent } from '../lib/format';
import type { Stats } from '../types';

export function Time({ stats, paused }: { stats: Stats; paused: boolean }) {
  const t = stats.totals;
  const total = timeSpent(t);
  const year = stats.year === 'all' ? new Date(stats.generatedAt).getFullYear() : stats.year;
  const values = Object.fromEntries(stats.daily.map((d) => [d.date, d.messages]));
  const ledger: [string, React.ReactNode][] = [
    ['Active days', <Num key="a" n={fmt(t.activeDays)} />],
    ['Longest streak', <Num key="s" n={fmt(t.longestStreak.days)} unit={t.longestStreak.days === 1 ? 'day' : 'days in a row'} />],
    ['Best day', t.bestDay ? <span key="b">{shortDate(t.bestDay.date)}{t.hoursKnown !== false && <span style={{ opacity: 0.7 }}> · {duration(t.bestDay.hours).n} {duration(t.bestDay.hours).short}</span>}</span> : '–'],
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
        {stats.year === 'all' ? 'So far, you have spent' : 'This year you spent'}
      </Reveal>
      <div style={{ position: 'relative', marginTop: 'calc(var(--u) * 5)' }}>
        <CountUp to={total.n} className="giant" delay={0.4} />
      </div>
      <Reveal as="h2" className="headline" delay={0.7} style={{ marginTop: 'calc(var(--u) * 3)', position: 'relative' }}>
        {total.long} <em>with Claude.</em>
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
      </Reveal>
    </>
  );
}
