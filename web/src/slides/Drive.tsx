import { Bars } from '../components/Bars';
import { Filler } from '../components/Filler';
import { Dial } from '../components/Illustrations';
import { Reveal } from '../components/Reveal';
import type { Stats } from '../types';

export const EFFORT_ORDER = ['low', 'medium', 'high', 'xhigh', 'max'];

/** Effort levels in their natural order, unknown levels last. */
export function orderedEffort(effort: Stats['favourite']['effort']) {
  const rank = (l: string) => {
    const i = EFFORT_ORDER.indexOf(l);
    return i < 0 ? EFFORT_ORDER.length : i;
  };
  return [...effort].sort((a, b) => rank(a.level) - rank(b.level));
}

/** Whether there is anything to show on this screen. */
export const hasDriveData = (stats: Stats) => stats.favourite.effort.length > 0 || stats.favourite.permissionModes.length > 0;

function permissionLine(label: string) {
  if (label === 'bypass permissions') return 'with every permission check skipped. Full trust.';
  if (label === 'auto mode') return 'in auto mode, letting Claude decide what needs asking.';
  if (label === 'accept edits') return 'accepting edits as they came.';
  if (label === 'plan mode') return 'in plan mode, thinking before touching anything.';
  if (label === 'ask before acting') return 'asking Claude to check with you first.';
  return `in ${label}.`;
}

export function Drive({ stats }: { stats: Stats }) {
  const fav = stats.favourite;
  const efforts = orderedEffort(fav.effort);
  const topEffort = fav.effort[0];
  const perm = fav.permissionModes[0];
  return (
    <>
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)', color: 'var(--ochre)' }}>
        How you drive Claude
      </Reveal>
      <Reveal as="h2" className="headline" delay={0.3} style={{ marginTop: 'calc(var(--u) * 3)' }}>
        {topEffort ? (
          <>
            Mostly at <em style={{ color: 'var(--ochre)' }}>{topEffort.level}</em> effort.
          </>
        ) : (
          <>
            Your <em style={{ color: 'var(--ochre)' }}>settings</em>.
          </>
        )}
      </Reveal>

      <Filler min="calc(var(--u) * 14)">{efforts.length > 0 && <Dial levels={efforts} size="96%" />}</Filler>

      {efforts.length > 0 && (
        <Reveal delay={1.1}>
          <p className="body" style={{ fontSize: 'calc(var(--u) * 3.6)', opacity: 0.8, marginBottom: 'calc(var(--u) * 2.6)' }}>
            Thinking effort, share of replies
          </p>
          <Bars
            rows={efforts.map((e) => ({ key: e.level, label: e.level, pct: e.share, color: e.level === topEffort?.level ? 'var(--ochre)' : 'var(--bisque)', strong: e.level === topEffort?.level }))}
            delay={1.3}
            track="color-mix(in srgb, var(--ivory) 14%, transparent)"
          />
        </Reveal>
      )}

      {perm && (
        <Reveal delay={1.7} style={{ borderTop: '1.5px solid color-mix(in srgb, var(--ivory) 30%, transparent)', marginTop: 'calc(var(--u) * 5)', paddingTop: 'calc(var(--u) * 4)', display: 'flex', gap: 'calc(var(--u) * 4)', alignItems: 'baseline' }}>
          <span style={{ fontFamily: 'var(--serif)', fontWeight: 600, fontSize: 'calc(var(--u) * 15)', lineHeight: 0.9, letterSpacing: '-0.03em', color: 'var(--ochre)' }}>{perm.share}%</span>
          <p className="body" style={{ fontSize: 'calc(var(--u) * 4.2)', lineHeight: 1.3 }}>
            of sessions {permissionLine(perm.label)}
            {fav.fastSharePct > 0 && <span style={{ display: 'block', opacity: 0.75, marginTop: 'calc(var(--u) * 1)', fontSize: '0.86em' }}>Fast mode on {fav.fastSharePct}% of replies.</span>}
          </p>
        </Reveal>
      )}
    </>
  );
}
