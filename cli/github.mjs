// Opt-in (--github): the GitHub contribution calendar of the signed-in `gh` user.
// Uses the user's own GitHub CLI session; skipped silently when gh is missing
// or not signed in. Off unless --github is passed.

import { execFileSync } from 'node:child_process';

export function githubCalendar(year) {
  const query = `query($from: DateTime!, $to: DateTime!) {
    viewer { login contributionsCollection(from: $from, to: $to) {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    } }
  }`;
  let out;
  try {
    out = execFileSync(
      'gh',
      ['api', 'graphql', '-f', `query=${query}`, '-f', `from=${year}-01-01T00:00:00Z`, '-f', `to=${year}-12-31T23:59:59Z`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000, windowsHide: true },
    );
  } catch {
    return null;
  }
  try {
    const v = JSON.parse(out).data.viewer;
    const cal = v.contributionsCollection.contributionCalendar;
    const days = {};
    for (const w of cal.weeks) for (const d of w.contributionDays) if (d.contributionCount) days[d.date] = d.contributionCount;
    return { year, total: cal.totalContributions, days };
  } catch {
    return null;
  }
}
