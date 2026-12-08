// Wording shared by the screens, the share text and the screen-reader labels.
// No imports, so the tests can load it directly in Node.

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
