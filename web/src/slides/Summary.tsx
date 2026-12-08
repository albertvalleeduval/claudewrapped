import { useState, type ReactNode } from 'react';
import { LanguageBar, YearGrid } from '../components/Charts';
import { ClaudeMark } from '../components/ClaudeMark';
import { Reveal } from '../components/Reveal';
import { fmt, monthName, shortDate } from '../data';
import { activeDaysIn, duration, projectLabel, timeSpent } from '../lib/format';
import type { Stats } from '../types';
import { ShareSheet } from '../share/ShareSheet';
import { NamesLink, topProjects } from './Projects';

export type CardFormat = 'story' | 'square' | 'portrait';
const CARD_HEIGHT: Record<CardFormat, number> = { story: 177.78, portrait: 125, square: 100 };
/** Project names on the card: at most 22 characters. */
const shortName = (name: string) => (name.length > 22 ? `${name.slice(0, 21).trimEnd()}…` : name);
const cu = (n: number) => `calc(var(--cu) * ${n})`;

function Tile({ label, value, sub, tone = 'paper', span = 1, small = false }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'paper' | 'clay' | 'kiln' | 'ochre'; span?: number; small?: boolean }) {
  const bg = { paper: 'var(--bisque)', clay: 'var(--clay)', kiln: 'var(--kiln)', ochre: 'var(--ochre)' }[tone];
  const fg = tone === 'kiln' ? 'var(--ivory)' : 'var(--soot)';
  return (
    <div style={{ gridColumn: `span ${span}`, background: bg, color: fg, borderRadius: cu(3.2), padding: small ? cu(2.4) : cu(2.6), display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: small ? 0 : cu(13), gap: small ? cu(1.2) : 0 }}>
      <span style={{ fontSize: cu(2.8), opacity: 0.75, lineHeight: 1.25 }}>{label}</span>
      <div>
        <div style={{ fontFamily: 'var(--serif)', fontWeight: 560, fontVariationSettings: "'opsz' 144, 'SOFT' 80", fontSize: small ? cu(6.2) : cu(7.4), lineHeight: 0.95, letterSpacing: '-0.03em' }}>{value}</div>
        {sub && <div style={{ fontSize: cu(2.8), marginTop: cu(0.7), opacity: 0.85, lineHeight: 1.25 }}>{sub}</div>}
      </div>
    </div>
  );
}

/**
 * The share card, a bento of the year. Sized with --cu (1% of the card width)
 * so the same markup renders as a preview and at 1080 px for export.
 */
/** 9:16 story, 4:5 portrait (LinkedIn and Instagram feed) or 1:1 square. */
export function ShareCard({ stats, hideNames, format, exporting = false }: { stats: Stats; hideNames: boolean; format: CardFormat; exporting?: boolean }) {
  const t = stats.totals;
  const square = format === 'square';
  const story = format === 'story';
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
        height: cu(CARD_HEIGHT[format]),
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
        <ClaudeMark size={cu(6.4)} />
      </div>
      <p style={{ margin: `${square ? cu(2.5) : cu(3.5)} 0 0`, fontSize: cu(3), fontWeight: 500, color: 'var(--kiln)' }}>Your Claude archetype</p>
      <p
        style={{
          margin: `${cu(0.8)} 0 0`,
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
        {t.hoursKnown === false ? (
          <Tile small={square} label="Days with Claude" value={fmt(t.activeDays)} tone="clay" />
        ) : (
          <Tile small={square} label={t.hours < 1 ? 'Minutes with Claude' : 'Hours with Claude'} value={fmt(timeSpent(t).n)} tone="clay" sub={square ? undefined : `${fmt(t.activeDays)} active ${t.activeDays === 1 ? 'day' : 'days'}`} />
        )}
        <Tile small={square} label={square ? 'Longest streak, days' : 'Longest streak'} value={fmt(t.longestStreak.days)} sub={square ? undefined : t.longestStreak.days === 1 ? 'day' : 'days in a row'} />
        {stats.commits ? <Tile small={square} label="Commits" value={fmt(stats.commits.total)} sub={square ? undefined : `${Math.round((stats.commits.coAuthoredWithClaude / stats.commits.total) * 100)}% with Claude`} /> : <Tile small={square} label="Sessions" value={fmt(t.sessions)} />}
        <Tile small={square} label="Model" value={model?.label ?? '–'} tone="kiln" sub={effort && !square ? `mostly ${effort.level} effort` : undefined} />
        {story && (
          <>
            <Tile label="Best month" value={t.bestMonth ? monthName(t.bestMonth.month) : '–'} sub={t.bestMonth && stats.year === 'all' ? t.bestMonth.month.slice(0, 4) : undefined} tone="ochre" />
            <Tile label="Best day" value={t.bestDay ? shortDate(t.bestDay.date) : '–'} sub={t.bestDay && t.hoursKnown !== false ? `${duration(t.bestDay.hours).n} ${duration(t.bestDay.hours).long}` : undefined} />
          </>
        )}
      </div>

      <div style={{ marginTop: cu(2), background: 'var(--bisque)', borderRadius: cu(3.2), padding: cu(2.6) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: cu(3), marginBottom: cu(1.6), opacity: 0.8 }}>
          <span>Every day of {year}</span>
          <span>{fmt(activeDaysIn(stats.daily, year))} active</span>
        </div>
        <YearGrid
          year={year}
          values={values}
          animate={false}
          colors={['color-mix(in srgb, var(--clay) 35%, var(--bisque))', 'color-mix(in srgb, var(--clay) 65%, var(--bisque))', 'var(--clay)', 'var(--kiln)']}
          empty="color-mix(in srgb, var(--soot) 7%, var(--bisque))"
        />
      </div>

      {story && stats.languages.length > 0 && (
        <div style={{ marginTop: cu(2), background: 'var(--bisque)', borderRadius: cu(3.2), padding: cu(2.6) }}>
          <div style={{ fontSize: cu(3), marginBottom: cu(1.6), opacity: 0.8 }}>Languages Claude wrote</div>
          <LanguageBar languages={stats.languages} height={cu(2.4)} legendSize={cu(2.8)} max={3} delay={0} legendOther={false} />
        </div>
      )}

      {story && projects.length > 0 && (
        // Always one line: long names are cut short and end in an ellipsis, so the
        // footer below can never be pushed out of the card.
        <div style={{ marginTop: cu(2.6), padding: `0 ${cu(1)}`, fontSize: cu(3.2), display: 'flex', gap: cu(2), flexWrap: 'nowrap', overflow: 'hidden', whiteSpace: 'nowrap', flexShrink: 0, lineHeight: 1.4 }}>
          <span style={{ opacity: 0.65, flexShrink: 0 }}>Top projects</span>
          {projects.map((p, i) => (
            <span key={p.name} style={{ fontWeight: 500, display: 'flex', minWidth: 0, flexShrink: 1 }}>
              <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', color: 'var(--clay)', marginRight: cu(1), flexShrink: 0 }}>{i + 1}</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{shortName(projectLabel(p.name, i, hideNames))}</span>
            </span>
          ))}
        </div>
      )}

      <div style={{ flex: 1 }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: cu(2.7), opacity: 0.6, marginTop: cu(2) }} className="mono">
        <span>npx claude-yearbook</span>
      </div>
    </div>
  );
}

export function Summary({ stats, hideNames, onToggleNames }: { stats: Stats; hideNames: boolean; onToggleNames: () => void }) {
  const [sharing, setSharing] = useState(false);
  return (
    <>
      <Reveal delay={0.1} style={{ display: 'flex', justifyContent: 'center' }}>
        <div style={{ ['--cu' as string]: 'min(calc(var(--u) * 0.84), calc((var(--fh, 177.78vw) - var(--u) * 46) / 177.78))', boxShadow: '0 calc(var(--u) * 3) calc(var(--u) * 8) rgba(27,24,20,.22)', borderRadius: 'calc(var(--u) * 2.6)' }}>
          <ShareCard stats={stats} hideNames={hideNames} format="story" />
        </div>
      </Reveal>
      <div style={{ flex: 1 }} />
      <Reveal delay={0.6} style={{ display: 'flex', gap: 'calc(var(--u) * 4)', justifyContent: 'center', alignItems: 'center' }}>
        <button type="button" className="pill interactive" onClick={() => setSharing(true)} aria-haspopup="dialog" style={{ paddingInline: 'calc(var(--u) * 7)' }}>
          Share
        </button>
        <NamesLink hideNames={hideNames} onToggle={onToggleNames} />
      </Reveal>
      {sharing && <ShareSheet stats={stats} hideNames={hideNames} onToggleNames={onToggleNames} onClose={() => setSharing(false)} />}
    </>
  );
}
