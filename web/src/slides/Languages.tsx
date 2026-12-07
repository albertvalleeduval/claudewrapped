import { Bars } from '../components/Bars';
import { Filler } from '../components/Filler';
import { Pot } from '../components/Illustrations';
import { Reveal } from '../components/Reveal';
import type { Stats } from '../types';

/** Colours that read on the Glaze ground, in rank order. */
const COLORS = ['var(--clay)', 'var(--ochre)', 'var(--kiln)', 'var(--moss)', 'var(--ivory)', 'var(--bisque)'];

/**
 * Prose and data formats: listed, but never crowned language of the year,
 * since a year of notes in Markdown says little about the code Claude wrote.
 */
export const FORMATS: Record<string, string> = {
  Markdown: 'docs',
  Text: 'notes',
  JSON: 'data',
  YAML: 'config',
  TOML: 'config',
};
const isFormat = (name: string) => name in FORMATS || name.startsWith('.');

/** The language of the year: the top programming language, else the top entry. */
export function languageOfYear(languages: Stats['languages']) {
  return languages.find((l) => !isFormat(l.name)) ?? languages[0] ?? null;
}

export function Languages({ stats }: { stats: Stats }) {
  const langs = stats.languages;
  const top = languageOfYear(langs);
  if (!top) return null;
  const others = langs.filter((l) => l !== top).slice(0, 5);
  const ranked = [top, ...others];
  const color = (name: string) => COLORS[ranked.findIndex((l) => l.name === name)] ?? 'var(--bisque)';
  // Long names shrink so they stay on one line.
  const size = Math.min(26, 88 / (top.name.length * 0.56));
  const share = Math.round(top.share);
  return (
    <>
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)', color: 'var(--kiln)' }}>
        The language Claude wrote most for you
      </Reveal>
      <Reveal delay={0.35} style={{ marginTop: 'calc(var(--u) * 4)' }}>
        <p
          style={{
            margin: 0,
            fontFamily: 'var(--serif)',
            fontWeight: 560,
            fontStyle: 'italic',
            fontVariationSettings: "'opsz' 144, 'SOFT' 100, 'WONK' 1",
            fontSize: `calc(var(--u) * ${size.toFixed(2)})`,
            lineHeight: 0.9,
            letterSpacing: '-0.035em',
            whiteSpace: 'nowrap',
          }}
        >
          {top.name}
        </p>
      </Reveal>
      <Reveal as="p" className="aside" delay={0.8} style={{ margin: 'calc(var(--u) * 4) 0 0', maxWidth: '80%' }}>
        {langs.length === 1 ? 'Every file Claude edited for you, all year.' : `${share}% of the files Claude edited for you.`}
      </Reveal>

      <Filler min="calc(var(--u) * 18)">
        <Pot bands={ranked.map((l) => ({ key: l.name, share: l.share, color: color(l.name) }))} size="76%" style={{ height: '92%', width: 'auto' }} />
      </Filler>

      {others.length > 0 && (
        <Reveal delay={1.2} style={{ marginTop: 'calc(var(--u) * 4)' }}>
          <p className="body" style={{ fontSize: 'calc(var(--u) * 3.6)', opacity: 0.75, marginBottom: 'calc(var(--u) * 2.6)' }}>
            Also on the wheel
          </p>
          <Bars
            rows={others.map((l) => ({
              key: l.name,
              label: FORMATS[l.name] ? `${l.name} · ${FORMATS[l.name]}` : l.name,
              pct: l.share,
              color: color(l.name),
            }))}
            delay={1.4}
          />
        </Reveal>
      )}
    </>
  );
}
