// API-equivalent prices in USD per million tokens, from
// https://platform.claude.com/docs/en/about-claude/pricing (checked December 2026).
// Claude Code subscriptions are not billed per token: this is only a "what it
// would have cost on the API" estimate.
//
// Rules applied per message:
// - cache writes: 1.25x input (5-minute TTL) or 2x input (1-hour TTL)
// - cache reads: per-model rate below (0.025x, 0.05x or 0.1x input)
// - fast mode (usage.speed === "fast"): the fast input/output prices, caching multipliers on top
// - US-only inference (usage.inference_geo === "us"): 1.1x on everything
// - Haiku 5.5: higher prices when the prompt (input + cache read + cache write) exceeds 100k tokens
// - web search: $10 per 1,000 searches
// Order matters: the first matching prefix wins, so keep more specific ids first.

/**
 * @typedef {{match: RegExp, label: string, input: number, output: number, cacheRead: number,
 *   fast?: {input: number, output: number}, long?: {threshold: number, input: number, output: number, cacheRead: number}}} Price
 */

/** @type {Price[]} */
export const PRICES = [
  { match: /^claude-(fable|mythos)-5-2/, label: '5.2', input: 8, output: 40, cacheRead: 0.2, fast: { input: 16, output: 80 } },
  { match: /^claude-(fable|mythos)-5-1/, label: '5.1', input: 10, output: 50, cacheRead: 0.25 },
  { match: /^claude-(fable|mythos)-5(?!-\d)/, label: '5', input: 10, output: 50, cacheRead: 1 },
  { match: /^claude-opus-5-5/, label: 'Opus 5.5', input: 4, output: 20, cacheRead: 0.2, fast: { input: 8, output: 40 } },
  { match: /^claude-opus-5(?!-\d)/, label: 'Opus 5', input: 5, output: 25, cacheRead: 0.5, fast: { input: 10, output: 50 } },
  { match: /^claude-opus-4-[5-9]/, label: 'Opus 4.5+', input: 5, output: 25, cacheRead: 0.5 },
  { match: /^claude-opus-4/, label: 'Opus 4 / 4.1', input: 15, output: 75, cacheRead: 1.5 },
  { match: /^claude-3-opus/, label: 'Opus 3', input: 15, output: 75, cacheRead: 1.5 },
  { match: /^claude-sonnet-5-5/, label: 'Sonnet 5.5', input: 2, output: 10, cacheRead: 0.1 },
  { match: /^claude-sonnet-5(?!-\d)/, label: 'Sonnet 5', input: 2, output: 10, cacheRead: 0.2 },
  { match: /^claude-sonnet-4/, label: 'Sonnet 4.x', input: 3, output: 15, cacheRead: 0.3 },
  { match: /^claude-3-[57]-sonnet/, label: 'Sonnet 3.x', input: 3, output: 15, cacheRead: 0.3 },
  {
    match: /^claude-haiku-5-5/,
    label: 'Haiku 5.5',
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
    long: { threshold: 100_000, input: 0.5, output: 2.5, cacheRead: 0.05 },
  },
  { match: /^claude-haiku-4/, label: 'Haiku 4.5', input: 1, output: 5, cacheRead: 0.1 },
  { match: /^claude-3-5-haiku/, label: 'Haiku 3.5', input: 0.8, output: 4, cacheRead: 0.08 },
];

export const WEB_SEARCH_USD = 0.01;

export function priceFor(model) {
  return PRICES.find((p) => p.match.test(model || '')) || null;
}

/** Turns "claude-opus-5-5" or "claude-sonnet-4-5-20250929" into "Opus 5.5" / "Sonnet 4.5". */
export function modelLabel(model) {
  // Version parts are one or two digits not followed by another digit, so the
  // date in "claude-opus-4-20250514" is never read as a minor version.
  const m = /^claude-(?:(\d)-(?:(\d)-)?)?([a-z]+)(?:-(\d{1,2})(?!\d))?(?:-(\d{1,2})(?!\d))?/.exec(model || '');
  if (!m) return model || 'Unknown';
  const family = m[3].charAt(0).toUpperCase() + m[3].slice(1);
  if (m[1]) return `${family} ${m[1]}${m[2] ? '.' + m[2] : ''}`;
  const major = m[4];
  const minor = m[5];
  return major ? `${family} ${major}${minor ? '.' + minor : ''}` : family;
}

/**
 * Cost of one API message.
 * @param {string} model
 * @param {{input:number, output:number, cacheRead:number, cacheWrite5m:number, cacheWrite1h:number,
 *   webSearches?:number, fast?:boolean, usOnly?:boolean}} t
 * @returns {number|null} null when the model is unknown
 */
export function messageCost(model, t) {
  const p = priceFor(model);
  if (!p) return null;
  let input = p.input;
  let output = p.output;
  let read = p.cacheRead;
  const prompt = t.input + t.cacheRead + t.cacheWrite5m + t.cacheWrite1h;
  if (p.long && prompt > p.long.threshold) ({ input, output, cacheRead: read } = p.long);
  if (t.fast && p.fast) {
    // Caching multipliers stack on the fast prices.
    read = (read / p.input) * p.fast.input;
    input = p.fast.input;
    output = p.fast.output;
  }
  let usd = (t.input * input + t.output * output + t.cacheRead * read + t.cacheWrite5m * input * 1.25 + t.cacheWrite1h * input * 2) / 1e6;
  if (t.usOnly) usd *= 1.1;
  return usd + (t.webSearches || 0) * WEB_SEARCH_USD;
}
