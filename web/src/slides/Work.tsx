import { Butterfly, Constellation } from '../components/Illustrations';
import { Filler } from '../components/Filler';
import { Reveal } from '../components/Reveal';
import { fmt, prettyTool, shortDate } from '../data';
import type { Stats } from '../types';

/** "4.0" hours, or "45" minutes for short sittings. */
function sitting(hours: number) {
  if (hours >= 1) return { n: hours >= 10 ? String(Math.round(hours)) : hours.toFixed(1), unit: 'h' };
  return { n: String(Math.max(1, Math.round(hours * 60))), unit: 'min' };
}

function Figure({ n, unit, label }: { n: string; unit?: string; label: string }) {
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <p
        className="num"
        style={{ margin: 0, fontFamily: 'var(--serif)', fontWeight: 560, fontVariationSettings: "'opsz' 144, 'SOFT' 60", fontSize: 'calc(var(--u) * 15)', lineHeight: 0.9, letterSpacing: '-0.035em' }}
      >
        {n}
        {unit && <span style={{ fontSize: '0.45em', fontWeight: 450, letterSpacing: 0, marginLeft: '0.12em' }}>{unit}</span>}
      </p>
      <p className="body" style={{ fontSize: 'calc(var(--u) * 3.6)', lineHeight: 1.3, marginTop: 'calc(var(--u) * 1.6)', maxWidth: '92%' }}>
        {label}
      </p>
    </div>
  );
}

export function Work({ stats, paused }: { stats: Stats; paused: boolean }) {
  const t = stats.totals;
  const tools = stats.tools.map((x) => ({ name: prettyTool(x.name), count: x.count }));
  const merged = new Map<string, number>();
  for (const x of tools) merged.set(x.name, (merged.get(x.name) || 0) + x.count);
  const top = [...merged.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  const longest = stats.longestSession;
  const s = longest ? sitting(longest.hours) : null;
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
      <Filler min="calc(var(--u) * 24)">
        <Reveal delay={0.5} style={{ width: '100%', height: '100%' }}>
          <Constellation items={top} size="100%" />
        </Reveal>
      </Filler>

      {(skill || slash) && (
        <Reveal as="p" className="aside" delay={1.2} style={{ margin: '0 0 calc(var(--u) * 5)', fontSize: 'calc(var(--u) * 4.8)', lineHeight: 1.25 }}>
          {skill && `Favourite skill: ${skill.name}.`} {slash && `Most typed command: ${slash.name}.`}
        </Reveal>
      )}

      <Reveal delay={1.5} style={{ display: 'flex', gap: 'calc(var(--u) * 5)', borderTop: '1.5px solid color-mix(in srgb, var(--soot) 30%, transparent)', paddingTop: 'calc(var(--u) * 4)' }}>
        {t.subagents > 0 && <Figure n={fmt(t.subagents)} label={t.subagents === 1 ? 'subagent sent off on an errand' : 'subagents sent off on errands'} />}
        {longest && s && <Figure n={s.n} unit={s.unit} label={`your longest unbroken sitting, ${shortDate(longest.date)}`} />}
      </Reveal>
    </>
  );
}
