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
  if (source === 'demo') return demo as Stats;
  const url = source === 'local' ? '/__local/stats.json' : '/api/stats';
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as Stats;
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

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-11-23" -> "Nov 23". */
export const shortDate = (d: string) => `${SHORT_MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

/** "2026-09-22".."2026-09-28" -> "Sep 22 to 28"; across months "Sep 22 to Oct 3". */
export function dateRange(from: string, to: string) {
  if (from.slice(0, 7) === to.slice(0, 7)) return `${shortDate(from)} to ${Number(to.slice(8, 10))}`;
  return `${shortDate(from)} to ${shortDate(to)}`;
}

/** "mcp__claude-in-chrome__javascript_tool" -> "javascript tool". */
export function prettyTool(name: string) {
  if (name.startsWith('mcp__')) return (name.split('__')[2] || name).replace(/_/g, ' ');
  return name;
}

/** Plain-language coverage line for footnotes. */
export function coverageLine(c: { from: string | null; to: string | null; gaps: { from: string; to: string }[]; hoursEstimated: boolean }) {
  if (!c.from || !c.to) return 'No data yet.';
  const parts = [`Data from ${shortDate(c.from)} to ${shortDate(c.to)}`];
  if (c.gaps.length) parts.push(`missing ${c.gaps.map((g) => dateRange(g.from, g.to)).join(', ')}`);
  if (c.hoursEstimated) parts.push('older hours estimated');
  return parts.join(' · ') + '.';
}
