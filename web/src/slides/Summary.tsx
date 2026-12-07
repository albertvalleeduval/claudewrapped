import { toPng } from 'html-to-image';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ember, raysFromStats } from '../components/Ember';
import { Reveal } from '../components/Reveal';
import { compact, fmt } from '../data';
import type { Stats } from '../types';
import { maskedName, topProjects } from './Projects';

type Format = 'story' | 'square';

/**
 * The share card. Sized with --cu (1% of the card width) so the same markup
 * renders as a preview inside the story and at 1080 px for export.
 */
function ShareCard({ stats, hideNames, format, exporting = false }: { stats: Stats; hideNames: boolean; format: Format; exporting?: boolean }) {
  const t = stats.totals;
  const square = format === 'square';
  const topModel = stats.models[0]?.label ?? 'n/a';
  const topTool = stats.tools[0]?.name ?? 'n/a';
  const projects = topProjects(stats).slice(0, 3);
  const year = stats.year === 'all' ? 'All time' : stats.year;
  const rows: [string, string][] = [
    ['Hours', fmt(t.hours)],
    ['Sessions', fmt(t.sessions)],
    ['Active days', fmt(t.activeDays)],
    ['Longest streak', `${t.longestStreak.days} days`],
    ['Tokens', compact(stats.tokens.total)],
    ['Favourite model', topModel],
    ['Favourite tool', topTool],
  ];
  const shownRows = square ? rows.slice(0, 4) : rows;
  const cu = (n: number) => `calc(var(--cu) * ${n})`;

  return (
    <div
      className="grain"
      style={{
        position: 'relative',
        width: cu(100),
        height: square ? cu(100) : cu(177.78),
        background: 'var(--ivory)',
        color: 'var(--soot)',
        borderRadius: exporting ? 0 : cu(4),
        overflow: 'hidden',
        padding: square ? cu(7) : cu(8),
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--sans)',
      }}
    >
      <Ember
        rays={raysFromStats(stats)}
        size={square ? cu(56) : cu(58)}
        color="var(--clay)"
        core="var(--kiln)"
        spin={false}
        grow={false}
        weight={6}
        style={{ position: 'absolute', right: square ? cu(-10) : cu(-10), top: square ? cu(-10) : cu(-8) }}
      />
      <p style={{ position: 'relative', margin: 0, fontSize: cu(4), fontWeight: 500 }}>{year} with Claude</p>
      <p
        style={{
          position: 'relative',
          margin: `${square ? cu(14) : cu(19)} 0 0`,
          fontFamily: 'var(--serif)',
          fontVariationSettings: "'opsz' 144, 'SOFT' 100, 'WONK' 1",
          fontStyle: 'italic',
          fontWeight: 450,
          fontSize: square ? cu(11) : cu(13.5),
          lineHeight: 0.95,
          letterSpacing: '-0.02em',
        }}
      >
        {stats.archetype.name}
      </p>
      {!square && (
        <p style={{ position: 'relative', margin: `${cu(3)} 0 0`, fontSize: cu(4.2), lineHeight: 1.35, maxWidth: '88%' }}>
          {stats.archetype.blurb}
        </p>
      )}

      <div style={{ marginTop: square ? cu(6) : cu(7) }}>
        {shownRows.map(([k, v]) => (
          <div
            key={k}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: `${square ? cu(1.8) : cu(1.9)} 0`,
              borderTop: '1px solid color-mix(in srgb, var(--soot) 22%, transparent)',
              fontSize: square ? cu(4) : cu(4.1),
            }}
          >
            <span>{k}</span>
            <span className="mono" style={{ fontWeight: 500 }}>
              {v}
            </span>
          </div>
        ))}
      </div>

      {!square && projects.length > 0 && (
        <div style={{ marginTop: cu(5) }}>
          <p style={{ margin: 0, fontSize: cu(3.6), opacity: 0.65 }}>Top projects</p>
          <ol style={{ listStyle: 'none', padding: 0, margin: `${cu(2)} 0 0`, display: 'grid', gap: cu(1.4) }}>
            {projects.map((p, i) => (
              <li key={p.name} style={{ display: 'flex', gap: cu(3), alignItems: 'baseline', fontSize: cu(4.6), fontWeight: 500 }}>
                <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', color: 'var(--clay)', width: cu(4) }}>{i + 1}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{hideNames ? maskedName(i) : p.name}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div style={{ flex: 1 }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: cu(3), opacity: 0.6, marginTop: cu(4) }} className="mono">
        <span>claude-wrapped</span>
        <span>unofficial · made locally</span>
      </div>
    </div>
  );
}

const EXPORT_W = 1080;

export function Summary({ stats, hideNames, onToggleNames }: { stats: Stats; hideNames: boolean; onToggleNames: () => void }) {
  const storyRef = useRef<HTMLDivElement>(null);
  const squareRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<Format | null>(null);

  const save = async (format: Format) => {
    const node = format === 'story' ? storyRef.current : squareRef.current;
    if (!node) return;
    setBusy(format);
    try {
      await document.fonts.ready;
      const url = await toPng(node, { pixelRatio: 1, cacheBust: true });
      const a = document.createElement('a');
      a.href = url;
      a.download = `claude-wrapped-${stats.year}-${format === 'story' ? '9x16' : '1x1'}.png`;
      a.click();
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Reveal delay={0.1} style={{ marginTop: 'calc(var(--u) * 1)', display: 'flex', justifyContent: 'center' }}>
        <div style={{ ['--cu' as string]: 'min(calc(var(--u) * 0.84), calc((var(--fh, 177.78vw) - var(--u) * 44) / 177.78))', boxShadow: '0 calc(var(--u) * 3) calc(var(--u) * 8) rgba(27,24,20,.25)', borderRadius: 'calc(var(--u) * 2.6)' }}>
          <ShareCard stats={stats} hideNames={hideNames} format="story" />
        </div>
      </Reveal>
      <div style={{ flex: 1 }} />
      <Reveal delay={0.6} style={{ display: 'flex', gap: 'calc(var(--u) * 2.4)', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="pill interactive" onClick={() => save('story')} disabled={!!busy}>
          {busy === 'story' ? 'Saving…' : 'Save story'}
        </button>
        <button type="button" className="pill interactive" onClick={() => save('square')} disabled={!!busy}>
          {busy === 'square' ? 'Saving…' : 'Save square'}
        </button>
        <button type="button" className={`pill interactive${hideNames ? '' : ' ghost'}`} onClick={onToggleNames} aria-pressed={hideNames}>
          {hideNames ? 'Names hidden' : 'Hide names'}
        </button>
      </Reveal>

      {/* Off-screen copies rendered at export size (1080 px wide). */}
      {createPortal(
        <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
          <div ref={storyRef} style={{ ['--cu' as string]: `${EXPORT_W / 100}px`, width: EXPORT_W }}>
            <ShareCard stats={stats} hideNames={hideNames} format="story" exporting />
          </div>
          <div ref={squareRef} style={{ ['--cu' as string]: `${EXPORT_W / 100}px`, width: EXPORT_W }}>
            <ShareCard stats={stats} hideNames={hideNames} format="square" exporting />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
