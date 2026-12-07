import { Num } from '../components/Charts';
import { Butterfly, Constellation } from '../components/Illustrations';
import { Filler } from '../components/Filler';
import { Reveal } from '../components/Reveal';
import { compact, fmt, prettyTool, shortDate } from '../data';
import type { Stats } from '../types';

export function Work({ stats, paused }: { stats: Stats; paused: boolean }) {
  const t = stats.totals;
  const tools = stats.tools.map((x) => ({ name: prettyTool(x.name), count: x.count }));
  const merged = new Map<string, number>();
  for (const x of tools) merged.set(x.name, (merged.get(x.name) || 0) + x.count);
  const top = [...merged.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  const busiest = t.busiestToolDay;
  const tiles: { value: React.ReactNode; label: string }[] = [
    { value: <Num n={fmt(t.subagents)} />, label: 'subagents sent off on errands' },
    busiest
      ? { value: <Num n={fmt(busiest.toolCalls)} />, label: `tool calls on ${shortDate(busiest.date)}, your busiest day` }
      : { value: <Num n={fmt(stats.longestSession?.hours ?? 0)} unit="h" />, label: 'in your longest session' },
    { value: <Num n={fmt(t.absolutelyRight)} />, label: '“You’re absolutely right”' },
    { value: <Num n={`+${compact(stats.lines.added)}`} unit={`/ −${compact(stats.lines.removed)}`} />, label: 'lines written and removed' },
  ];
  const skill = stats.skills[0];
  const slash = stats.slashCommands[0];
  return (
    <>
      <Butterfly size="calc(var(--u) * 30)" paused={paused} style={{ position: 'absolute', right: 'calc(var(--u) * 5)', top: 'calc(var(--u) * 14)' }} />
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)' }}>
        {fmt(t.toolCalls)} tool calls later
      </Reveal>
      <Reveal as="h2" className="headline" delay={0.3} style={{ marginTop: 'calc(var(--u) * 3)' }}>
        How you <em>work</em>
      </Reveal>

      {/* The constellation takes whatever height is left, up to the full width. */}
      <Filler min="calc(var(--u) * 20)">
        <Reveal delay={0.5} style={{ width: '92%', height: '92%' }}>
          <Constellation items={top} size="100%" />
        </Reveal>
      </Filler>

      <Reveal delay={1.4} style={{ marginTop: 'calc(var(--u) * 3)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'calc(var(--u) * 2.4)' }}>
        {tiles.map((x) => (
          <div key={x.label} style={{ background: 'color-mix(in srgb, var(--ivory) 55%, transparent)', borderRadius: 'calc(var(--u) * 3)', padding: 'calc(var(--u) * 3) calc(var(--u) * 3.4)' }}>
            <div style={{ fontSize: 'calc(var(--u) * 7)', fontWeight: 500, lineHeight: 1, letterSpacing: '-0.02em' }}>{x.value}</div>
            <div style={{ fontSize: 'calc(var(--u) * 3.2)', marginTop: 'calc(var(--u) * 1.6)', lineHeight: 1.3 }}>{x.label}</div>
          </div>
        ))}
      </Reveal>
      {(skill || slash) && (
        <Reveal as="p" className="aside" delay={1.8} style={{ margin: 'calc(var(--u) * 4) 0 0', fontSize: 'calc(var(--u) * 4.2)' }}>
          {skill && `Favourite skill: ${skill.name}.`} {slash && `Most typed command: ${slash.name}.`}
        </Reveal>
      )}
    </>
  );
}
