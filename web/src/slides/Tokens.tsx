import { motion, useReducedMotion } from 'motion/react';
import { CountUp } from '../components/CountUp';
import { PaperStack } from '../components/Illustrations';
import { Reveal } from '../components/Reveal';
import { fmt } from '../data';
import type { Stats } from '../types';

const LANDMARKS = [
  { name: 'Everest', m: 8849, tower: false },
  { name: 'Mont Blanc', m: 4806, tower: false },
  { name: 'the Burj Khalifa', m: 828, tower: true },
  { name: 'the Eiffel Tower', m: 330, tower: true },
  { name: 'the Statue of Liberty', m: 93, tower: true },
];

/** Tokens printed as paperback pages (0.75 words a token, 300 words a page, 0.1 mm a sheet). */
export function paperHeight(tokens: number) {
  const meters = ((tokens * 0.75) / 300) * 0.0001;
  const landmark = LANDMARKS.find((l) => meters >= l.m * 0.7) ?? LANDMARKS[LANDMARKS.length - 1];
  const ratio = meters / landmark.m;
  let phrase: string;
  if (ratio >= 1.8) phrase = `${Math.round(ratio)} times the height of ${landmark.name}`;
  else if (ratio >= 1.05) phrase = `taller than ${landmark.name}`;
  else if (ratio >= 0.9) phrase = `about as tall as ${landmark.name}`;
  else phrase = `nearly as tall as ${landmark.name}`;
  return { meters, km: meters / 1000, landmark, ratio, phrase };
}

function scaleWord(n: number) {
  if (n >= 1e9) return { value: n / 1e9, word: 'billion' };
  if (n >= 1e6) return { value: n / 1e6, word: 'million' };
  return { value: n / 1e3, word: 'thousand' };
}

export function Tokens({ stats }: { stats: Stats }) {
  const reduced = useReducedMotion();
  const tk = stats.tokens;
  const { value, word } = scaleWord(tk.total);
  const paper = paperHeight(tk.total);
  const cachePct = tk.total ? Math.round((tk.cacheRead / tk.total) * 100) : 0;
  const year = stats.year === 'all' ? new Date(stats.generatedAt).getFullYear() : stats.year;
  const months = Array.from({ length: 12 }, (_, i) => stats.cost.byMonth.find((m) => m.month === `${year}-${String(i + 1).padStart(2, '0')}`)?.usd ?? 0);
  const maxMonth = Math.max(1, ...months);
  const height = paper.km >= 1 ? `${paper.km.toFixed(1)} km` : `${fmt(paper.meters)} m`;
  return (
    <>
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)' }}>
        Words passed back and forth
      </Reveal>
      <div style={{ marginTop: 'calc(var(--u) * 4)', display: 'flex', alignItems: 'baseline', gap: 'calc(var(--u) * 3)' }}>
        <CountUp to={value} format={(n) => n.toFixed(value >= 100 ? 0 : 1)} className="giant tokens-giant" delay={0.3} />
      </div>
      <Reveal as="h2" className="headline" delay={0.6} style={{ marginTop: 'calc(var(--u) * 2)' }}>
        {word} <em>tokens.</em>
      </Reveal>

      <Reveal delay={1} style={{ display: 'grid', gridTemplateColumns: '1fr calc(var(--u) * 36)', gap: 'calc(var(--u) * 3)', alignItems: 'end', marginTop: 'calc(var(--u) * 5)' }}>
        <p className="aside" style={{ margin: 0, fontSize: 'calc(var(--u) * 4.4)' }}>
          Printed as paperbacks, a stack {height} high: {paper.phrase}.
        </p>
        <PaperStack ratio={paper.ratio} tower={paper.landmark.tower} size="calc(var(--u) * 36)" />
      </Reveal>
      <Reveal as="p" className="body" delay={1.4} style={{ marginTop: 'calc(var(--u) * 3.4)', fontSize: 'calc(var(--u) * 3.5)' }}>
        {cachePct}% of it was Claude rereading its own notes from the cache, which is why it costs far less than it sounds.
      </Reveal>

      <div style={{ flex: 1, minHeight: 'calc(var(--u) * 4)' }} />

      <Reveal delay={1.8} style={{ borderTop: '1.5px solid color-mix(in srgb, var(--soot) 30%, transparent)', paddingTop: 'calc(var(--u) * 3)' }}>
        <p className="kicker" style={{ fontSize: 'calc(var(--u) * 3.6)', opacity: 0.8 }}>
          At API prices, that is {stats.cost.lowerBound ? 'at least' : 'about'}
        </p>
        <p style={{ margin: 'calc(var(--u) * 1) 0 0', fontFamily: 'var(--serif)', fontWeight: 600, fontSize: 'calc(var(--u) * 12.5)', lineHeight: 1, letterSpacing: '-0.03em' }}>
          ${fmt(stats.cost.totalUSD)}
        </p>
        <div style={{ display: 'flex', gap: 'calc(var(--u) * 1.2)', alignItems: 'flex-end', height: 'calc(var(--u) * 10)', marginTop: 'calc(var(--u) * 2.4)' }} role="img" aria-label="Cost by month">
          {months.map((usd, i) => (
            <div key={i} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 'calc(var(--u) * 0.8)' }}>
              <motion.div
                style={{ width: '100%', height: `${Math.max(3, (usd / maxMonth) * 100)}%`, borderRadius: 'calc(var(--u) * 1)', background: usd ? 'var(--kiln)' : 'color-mix(in srgb, var(--soot) 12%, transparent)', transformOrigin: 'bottom' }}
                initial={reduced ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ type: 'spring', stiffness: 120, damping: 18, delay: 2 + i * 0.05 }}
              />
              <span className="mono" style={{ fontSize: 'calc(var(--u) * 2.4)', opacity: 0.7 }}>
                {'JFMAMJJASOND'[i]}
              </span>
            </div>
          ))}
        </div>
        <p className="mono" style={{ margin: 'calc(var(--u) * 2.4) 0 0', fontSize: 'calc(var(--u) * 2.6)', opacity: 0.7 }}>
          Subscriptions are not billed this way: this is what the same tokens would cost on the API.
        </p>
      </Reveal>
    </>
  );
}
