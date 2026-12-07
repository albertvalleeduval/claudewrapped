import { toPng } from 'html-to-image';
import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LanguageBar, YearGrid } from '../components/Charts';
import { Ember, raysFromStats } from '../components/Ember';
import { Reveal } from '../components/Reveal';
import { fmt, monthName, shortDate } from '../data';
import type { Stats } from '../types';
import { maskedName, topProjects } from './Projects';

type Format = 'story' | 'square';
const cu = (n: number) => `calc(var(--cu) * ${n})`;

function Tile({ label, value, sub, tone = 'paper', span = 1, small = false }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'paper' | 'clay' | 'kiln' | 'ochre'; span?: number; small?: boolean }) {
  const bg = { paper: 'var(--bisque)', clay: 'var(--clay)', kiln: 'var(--kiln)', ochre: 'var(--ochre)' }[tone];
  const fg = tone === 'kiln' ? 'var(--ivory)' : 'var(--soot)';
  return (
    <div style={{ gridColumn: `span ${span}`, background: bg, color: fg, borderRadius: cu(3.2), padding: small ? cu(2.4) : cu(3), display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: small ? 0 : cu(13), gap: small ? cu(1.2) : 0 }}>
      <span style={{ fontSize: cu(3), opacity: 0.75 }}>{label}</span>
      <div>
        <div style={{ fontFamily: 'var(--serif)', fontWeight: 560, fontVariationSettings: "'opsz' 144, 'SOFT' 80", fontSize: small ? cu(6.2) : cu(7.4), lineHeight: 0.95, letterSpacing: '-0.03em' }}>{value}</div>
        {sub && <div style={{ fontSize: cu(3), marginTop: cu(1), opacity: 0.85 }}>{sub}</div>}
      </div>
    </div>
  );
}

/**
 * The share card, a bento of the year. Sized with --cu (1% of the card width)
 * so the same markup renders as a preview and at 1080 px for export.
 */
function ShareCard({ stats, hideNames, format, exporting = false }: { stats: Stats; hideNames: boolean; format: Format; exporting?: boolean }) {
  const t = stats.totals;
  const square = format === 'square';
  const year = stats.year === 'all' ? new Date(stats.generatedAt).getFullYear() : stats.year;
  const projects = topProjects(stats).slice(0, 3);
  const values = Object.fromEntries(stats.daily.map((d) => [d.date, d.messages]));
  const model = stats.favourite.model;
  const effort = stats.favourite.effort[0];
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
        padding: square ? cu(6) : cu(6.5),
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--sans)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: cu(3.4), fontWeight: 500 }}>{stats.year === 'all' ? 'All time' : year} with Claude</span>
        <Ember rays={raysFromStats(stats)} size={cu(9)} color="var(--clay)" spin={false} grow={false} weight={7} />
      </div>
      <p
        style={{
          margin: `${square ? cu(3) : cu(4)} 0 0`,
          fontFamily: 'var(--serif)',
          fontVariationSettings: "'opsz' 144, 'SOFT' 100, 'WONK' 1",
          fontStyle: 'italic',
          fontWeight: 450,
          fontSize: square ? cu(9.5) : cu(11.5),
          lineHeight: 0.95,
          letterSpacing: '-0.02em',
        }}
      >
        {stats.archetype.name}
      </p>
      {!square && <p style={{ margin: `${cu(2)} 0 0`, fontSize: cu(3.3), lineHeight: 1.35 }}>{stats.archetype.blurb}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: cu(2), marginTop: square ? cu(3.5) : cu(4) }}>
        <Tile small={square} label="Hours with Claude" value={fmt(t.hours)} tone="clay" sub={square ? undefined : `${fmt(t.activeDays)} active days`} />
        <Tile small={square} label={square ? 'Longest streak, days' : 'Longest streak'} value={fmt(t.longestStreak.days)} sub={square ? undefined : 'days in a row'} />
        {stats.commits ? <Tile small={square} label="Commits" value={fmt(stats.commits.total)} sub={square ? undefined : `${Math.round((stats.commits.coAuthoredWithClaude / stats.commits.total) * 100)}% with Claude`} /> : <Tile small={square} label="Sessions" value={fmt(t.sessions)} />}
        <Tile small={square} label="Model" value={model?.label ?? '–'} tone="kiln" sub={effort && !square ? `mostly ${effort.level} effort` : undefined} />
        {!square && (
          <>
            <Tile label="Best month" value={t.bestMonth ? monthName(t.bestMonth.month) : '–'} tone="ochre" />
            <Tile label="Best day" value={t.bestDay ? shortDate(t.bestDay.date) : '–'} sub={t.bestDay ? `${Math.round(t.bestDay.hours)} hours` : undefined} />
          </>
        )}
      </div>

      <div style={{ marginTop: cu(2), background: 'var(--bisque)', borderRadius: cu(3.2), padding: cu(3) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: cu(3), marginBottom: cu(1.6), opacity: 0.8 }}>
          <span>Every day of {year}</span>
          <span>{fmt(t.activeDays)} active</span>
        </div>
        <YearGrid
          year={year}
          values={values}
          animate={false}
          colors={['color-mix(in srgb, var(--clay) 35%, var(--bisque))', 'color-mix(in srgb, var(--clay) 65%, var(--bisque))', 'var(--clay)', 'var(--kiln)']}
          empty="color-mix(in srgb, var(--soot) 7%, var(--bisque))"
        />
      </div>

      {!square && stats.languages.length > 0 && (
        <div style={{ marginTop: cu(2), background: 'var(--bisque)', borderRadius: cu(3.2), padding: cu(3) }}>
          <div style={{ fontSize: cu(3), marginBottom: cu(1.6), opacity: 0.8 }}>Languages Claude wrote</div>
          <LanguageBar languages={stats.languages} height={cu(2.4)} legendSize={cu(2.8)} max={3} delay={0} legendOther={false} />
        </div>
      )}

      {!square && projects.length > 0 && (
        <div style={{ marginTop: cu(2.6), padding: `0 ${cu(1)}`, fontSize: cu(3.2), display: 'flex', gap: cu(2), flexWrap: 'wrap' }}>
          <span style={{ opacity: 0.65 }}>Top projects</span>
          {projects.map((p, i) => (
            <span key={p.name} style={{ fontWeight: 500 }}>
              <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', color: 'var(--clay)', marginRight: cu(1) }}>{i + 1}</span>
              {hideNames ? maskedName(i) : p.name}
            </span>
          ))}
        </div>
      )}

      <div style={{ flex: 1 }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: cu(2.7), opacity: 0.6, marginTop: cu(2) }} className="mono">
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
      <Reveal delay={0.1} style={{ display: 'flex', justifyContent: 'center' }}>
        <div style={{ ['--cu' as string]: 'min(calc(var(--u) * 0.84), calc((var(--fh, 177.78vw) - var(--u) * 46) / 177.78))', boxShadow: '0 calc(var(--u) * 3) calc(var(--u) * 8) rgba(27,24,20,.22)', borderRadius: 'calc(var(--u) * 2.6)' }}>
          <ShareCard stats={stats} hideNames={hideNames} format="story" />
        </div>
      </Reveal>
      <div style={{ flex: 1 }} />
      <Reveal delay={0.6} style={{ display: 'flex', gap: 'calc(var(--u) * 1.6)', justifyContent: 'center', fontSize: 'calc(var(--u) * 0.92)' }}>
        <button type="button" className="pill interactive" onClick={() => save('story')} disabled={!!busy}>
          {busy === 'story' ? 'Saving…' : 'Save story'}
        </button>
        <button type="button" className="pill interactive" onClick={() => save('square')} disabled={!!busy}>
          {busy === 'square' ? 'Saving…' : 'Save square'}
        </button>
        <button type="button" className={`pill interactive${hideNames ? '' : ' ghost'}`} onClick={onToggleNames} aria-pressed={hideNames}>
          {hideNames ? 'Show names' : 'Hide names'}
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
