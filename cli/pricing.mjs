// API-equivalent prices in USD per million tokens.
// Claude Code subscriptions are not billed per token: this is only a "what it
// would have cost on the API" estimate. Cache writes are priced at 1.25x input
// (5-minute TTL) or 2x input (1-hour TTL). Cache reads vary by model.
// Order matters: the first matching prefix wins, so keep more specific ids first.

/** @type {Array<{match: RegExp, label: string, input: number, output: number, cacheRead: number}>} */
export const PRICES = [
  { match: /^claude-fable-5-2/, label: 'Fable 5.2', input: 8, output: 40, cacheRead: 0.2 },
  { match: /^claude-fable-5-1/, label: 'Fable 5.1', input: 10, output: 50, cacheRead: 0.25 },
  { match: /^claude-fable-5/, label: 'Fable 5', input: 10, output: 50, cacheRead: 1 },
  { match: /^claude-mythos-5-2/, label: 'Mythos 5.2', input: 8, output: 40, cacheRead: 0.2 },
  { match: /^claude-mythos-5-1/, label: 'Mythos 5.1', input: 10, output: 50, cacheRead: 0.25 },
  { match: /^claude-mythos-5/, label: 'Mythos 5', input: 10, output: 50, cacheRead: 1 },
  { match: /^claude-opus-5-5/, label: 'Opus 5.5', input: 4, output: 20, cacheRead: 0.2 },
  { match: /^claude-opus-5/, label: 'Opus 5', input: 5, output: 25, cacheRead: 0.5 },
  { match: /^claude-opus-4-[5-9]/, label: 'Opus 4.x', input: 5, output: 25, cacheRead: 0.5 },
  { match: /^claude-opus-4/, label: 'Opus 4', input: 15, output: 75, cacheRead: 1.5 },
  { match: /^claude-3-opus/, label: 'Opus 3', input: 15, output: 75, cacheRead: 1.5 },
  { match: /^claude-sonnet-5-5/, label: 'Sonnet 5.5', input: 2, output: 10, cacheRead: 0.1 },
  { match: /^claude-sonnet-5/, label: 'Sonnet 5', input: 2, output: 10, cacheRead: 0.2 },
  { match: /^claude-sonnet-4/, label: 'Sonnet 4.x', input: 3, output: 15, cacheRead: 0.3 },
  { match: /^claude-3-[57]-sonnet/, label: 'Sonnet 3.x', input: 3, output: 15, cacheRead: 0.3 },
  { match: /^claude-haiku-5-5/, label: 'Haiku 5.5', input: 0.1, output: 0.5, cacheRead: 0.01 },
  { match: /^claude-haiku-4/, label: 'Haiku 4.5', input: 1, output: 5, cacheRead: 0.1 },
  { match: /^claude-3-5-haiku/, label: 'Haiku 3.5', input: 0.8, output: 4, cacheRead: 0.08 },
];

export function priceFor(model) {
  return PRICES.find((p) => p.match.test(model || '')) || null;
}

/** Turns "claude-opus-5-5" or "claude-sonnet-4-5-20250929" into "Opus 5.5" / "Sonnet 4.5". */
export function modelLabel(model) {
  const m = /^claude-(?:(\d)-(?:(\d)-)?)?([a-z]+)(?:-(\d+))?(?:-(\d{1,2}))?(?:-\d{8})?/.exec(model || '');
  if (!m) return model || 'Unknown';
  const family = m[3].charAt(0).toUpperCase() + m[3].slice(1);
  if (m[1]) return `${family} ${m[1]}${m[2] ? '.' + m[2] : ''}`; // claude-3-5-sonnet style
  const major = m[4];
  const minor = m[5];
  return major ? `${family} ${major}${minor ? '.' + minor : ''}` : family;
}

/**
 * @param {string} model
 * @param {{input:number, output:number, cacheRead:number, cacheWrite5m:number, cacheWrite1h:number}} t
 */
export function costFor(model, t) {
  const p = priceFor(model);
  if (!p) return null;
  return (
    (t.input * p.input +
      t.output * p.output +
      t.cacheRead * p.cacheRead +
      t.cacheWrite5m * p.input * 1.25 +
      t.cacheWrite1h * p.input * 2) /
    1e6
  );
}
