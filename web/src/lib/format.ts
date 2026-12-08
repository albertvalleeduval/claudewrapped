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
