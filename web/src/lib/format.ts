// Wording shared by the screens, the share text and the screen-reader labels.
// Type imports only, so the tests can load it directly in Node.

import type { Stats } from '../types';

/** A duration for small and large years alike: minutes under an hour, else whole hours. */
export function duration(hours: number) {
  if (hours < 1) {
    const m = Math.max(1, Math.round(hours * 60));
    return { n: m, short: 'min', long: m === 1 ? 'minute' : 'minutes' };
  }
  const h = Math.round(hours);
  return { n: h, short: 'h', long: h === 1 ? 'hour' : 'hours' };
}

/** Days with any activity in one calendar year (the year grid shows a single year, even for --year all). */
export function activeDaysIn(daily: { date: string; messages: number }[], year: number) {
  return daily.filter((d) => d.messages > 0 && d.date.startsWith(`${year}-`)).length;
}

/** Time spent with Claude, or active days when the hours are unknown. */
export function timeSpent(t: { hours: number; activeDays: number; hoursKnown?: boolean }) {
  if (t.hoursKnown === false) return { n: t.activeDays, short: t.activeDays === 1 ? 'day' : 'days', long: t.activeDays === 1 ? 'day' : 'days' };
  return duration(t.hours);
}

/** "12 minutes", "1 hour", "470 hours", or "41 days" when hours are unknown. */
export function timeSpentText(t: Stats['totals']) {
  const d = timeSpent(t);
  return `${d.n.toLocaleString('en-US')} ${d.long}`;
}

/** Text for the X compose window. Only numbers the card already shows, never project names. */
export function postText(stats: Stats) {
  const year = stats.year === 'all' ? 'My time' : `My ${stats.year}`;
  const parts = [timeSpentText(stats.totals), `a ${stats.totals.longestStreak.days}-day streak`];
  if (stats.favourite.model) parts.push(`mostly ${stats.favourite.model.label}`);
  return `${year} with Claude: ${parts.join(', ')}. Apparently I'm ${stats.archetype.name}. #ClaudeWrapped`;
}

/**
 * How a project is shown. Sessions started in the home folder and tied to no
 * repository share the bucket "~", shown as Home folder (it names nothing
 * private, so it stays as is when names are hidden). Other names become
 * Project A, B, C… when hidden.
 */
export function projectLabel(name: string, index: number, hideNames: boolean) {
  if (name === '~') return 'Home folder';
  return hideNames ? `Project ${String.fromCharCode(65 + index)}` : name;
}
