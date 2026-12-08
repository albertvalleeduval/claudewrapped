// Plain-text coverage report for the terminal: which spans each config folder
// covers, what is missing, and the cleanupPeriodDays tip.

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (d) => `${SHORT_MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

/** What the story is built from, and what is missing. Printed, never shown in the story. */
export function coverageReport(stats) {
  const c = stats.coverage;
  if (!c.from || !c.to) return ['Coverage: no activity found for this period.'];
  const lines = [`Coverage: ${shortDate(c.from)} to ${shortDate(c.to)}, ${stats.totals.activeDays} active days.`];
  for (const s of c.sources) {
    const what = s.kind === 'logs' ? `session logs${s.sessions != null ? ` (${s.sessions} ${s.sessions === 1 ? 'session' : 'sessions'})` : ''}` : 'stats cache (daily totals only)';
    lines.push(`  ${s.label}: ${what}, ${shortDate(s.from)} to ${shortDate(s.to)}`);
  }
  for (const g of c.gaps) lines.push(`  missing: ${shortDate(g.from)} to ${shortDate(g.to)} (${g.days} days with no data)`);
  if (stats.totals.hoursKnown === false) lines.push('  No session log gives a pace for the days known only from the stats cache, so hours are left out.');
  else if (c.hoursEstimated) lines.push('  Hours on days known only from the stats cache are estimated from your average pace.');
  if (stats.cost.lowerBound) lines.push('  History is incomplete, so token and cost totals are lower bounds.');
  if (c.cleanupTip) {
    lines.push(
      '',
      'Tip: Claude Code deletes session logs after 30 days by default. To keep a whole year',
      'for next time, add this to ~/.claude/settings.json (and to every other config folder):',
      '  "cleanupPeriodDays": 400',
    );
  }
  return lines;
}
