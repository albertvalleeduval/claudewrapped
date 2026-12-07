import demo from './demo/demo-stats.json';
import type { Stats } from './types';

export type DataSource = 'demo' | 'local' | 'api';

export function dataSourceFromUrl(): DataSource {
  const v = new URLSearchParams(window.location.search).get('data');
  if (v === 'local' && import.meta.env.DEV) return 'local';
  if (v === 'api') return 'api';
  return 'demo';
}

/**
 * demo: invented numbers bundled with the app (screenshots, public preview).
 * local: dev server only, reads the git-ignored .local/stats.json.
 * api: served by the CLI on 127.0.0.1.
 */
export async function loadStats(source: DataSource): Promise<Stats> {
  if (source === 'demo') return devOverrides(structuredClone(demo) as Stats);
  const url = source === 'local' ? '/__local/stats.json' : '/api/stats';
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(await res.text());
  return devOverrides((await res.json()) as Stats);
}

/** A URL parameter, honoured on the dev server only. */
export function devParam(name: string) {
  return import.meta.env.DEV ? new URLSearchParams(window.location.search).get(name) : null;
}

/** Invented 40-character project names, to check that long names never break a layout. */
const LONG_NAMES = [
  'an-extremely-long-project-name-for-tests',
  'another-very-long-repository-name-here-x',
  'third-project-with-a-forty-char-name-yes',
  'fourth-project-name-that-goes-on-and-on1',
  'fifth-and-final-long-project-name-ok-bye',
];

/**
 * Dev server only: `&tokens=2e6` previews the tokens screen for another token
 * count, `&projects=long` gives every project a 40-character name.
 */
function devOverrides(stats: Stats): Stats {
  if (!import.meta.env.DEV) return stats;
  if (devParam('projects') === 'long') stats.projects = stats.projects.map((p, i) => ({ ...p, name: LONG_NAMES[i % LONG_NAMES.length] + (i >= LONG_NAMES.length ? i : '') }));
  const tokens = Number(new URLSearchParams(window.location.search).get('tokens'));
  if (tokens > 0) {
    const k = tokens / (stats.tokens.total || 1);
    stats.tokens = { ...stats.tokens, total: tokens };
    stats.cost = { ...stats.cost, totalUSD: stats.cost.totalUSD * k };
  }
  return stats;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const monthName = (key: string) => MONTHS[Number(key.slice(5, 7)) - 1] ?? key;

export function hourLabel(h: number) {
  if (h === 0) return 'midnight';
  if (h === 12) return 'noon';
  return h < 12 ? `${h} am` : `${h - 12} pm`;
}

export function compact(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}k`;
  return n.toLocaleString('en-US');
}

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** A duration for small and large years alike: minutes under an hour, else whole hours. */
export function duration(hours: number) {
  if (hours < 1) {
    const m = Math.max(1, Math.round(hours * 60));
    return { n: m, short: 'min', long: m === 1 ? 'minute' : 'minutes' };
  }
  const h = Math.round(hours);
  return { n: h, short: 'h', long: h === 1 ? 'hour' : 'hours' };
}


const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-11-23" -> "Nov 23". */
export const shortDate = (d: string) => `${SHORT_MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

/** "mcp__claude-in-chrome__javascript_tool" -> "javascript tool". */
export function prettyTool(name: string) {
  if (name.startsWith('mcp__')) return (name.split('__')[2] || name).replace(/_/g, ' ');
  return name;
}
