import { CountUp } from '../components/CountUp';
import { Filler } from '../components/Filler';
import { PaperStack } from '../components/Illustrations';
import { Reveal } from '../components/Reveal';
import { fmt } from '../data';
import { paperHeight } from '../lib/paper';
import type { Stats } from '../types';

function scaleWord(n: number) {
  if (n >= 1e12) return { value: n / 1e12, word: 'trillion' };
  if (n >= 1e9) return { value: n / 1e9, word: 'billion' };
  if (n >= 1e6) return { value: n / 1e6, word: 'million' };
  if (n >= 1e4) return { value: n / 1e3, word: 'thousand' };
  return { value: n, word: '' };
}

export function Tokens({ stats }: { stats: Stats }) {
  const tk = stats.tokens;
  const { value, word } = scaleWord(tk.total);
  const paper = paperHeight(tk.total);
  const usd = stats.cost.totalUSD;
  const price = `$${usd < 10 ? usd.toFixed(2) : fmt(usd)}`;
  // Second biggest thing on the screen, shrunk only when a long amount would not fit.
  const priceSize = Math.min(19, 84 / (price.length * 0.6));
  return (
    <>
      <Reveal as="p" className="kicker" delay={0.1} style={{ marginTop: 'calc(var(--u) * 6)' }}>
        Words passed back and forth
      </Reveal>
      <div style={{ marginTop: 'calc(var(--u) * 4)' }}>
        <CountUp to={value} format={(n) => (word ? n.toFixed(value >= 100 ? 0 : 1).replace(/[.]0$/, '') : fmt(n))} className="giant tokens-giant" delay={0.3} />
      </div>
      <Reveal as="h2" className="headline" delay={0.6} style={{ marginTop: 'calc(var(--u) * 2)' }}>
        {word} <em>tokens.</em>
      </Reveal>

      <Reveal as="p" className="aside" delay={1} style={{ margin: 'calc(var(--u) * 5) 0 0', fontSize: 'calc(var(--u) * 4.6)', maxWidth: '92%' }}>
        Printed as paperbacks, a stack {paper.height} high: {paper.phrase}.
      </Reveal>
      <Filler min="calc(var(--u) * 14)">
        <PaperStack ratio={paper.ratio} kind={paper.kind} books={paper.books} size="100%" style={{ height: '100%' }} />
      </Filler>

      <Reveal delay={1.6} style={{ borderTop: '1.5px solid color-mix(in srgb, var(--soot) 30%, transparent)', paddingTop: 'calc(var(--u) * 3.4)' }}>
        <p className="kicker" style={{ fontSize: 'calc(var(--u) * 4)' }}>
          At API prices, that is {stats.cost.lowerBound ? 'at least' : 'about'}
        </p>
        <p
          style={{
            margin: 'calc(var(--u) * 1.4) 0 0',
            fontFamily: 'var(--serif)',
            fontWeight: 600,
            fontVariationSettings: "'opsz' 144, 'SOFT' 50",
            fontSize: `calc(var(--u) * ${priceSize.toFixed(2)})`,
            lineHeight: 0.9,
            letterSpacing: '-0.04em',
            color: 'var(--kiln)',
            whiteSpace: 'nowrap',
          }}
        >
          {price}
        </p>
      </Reveal>
    </>
  );
}
