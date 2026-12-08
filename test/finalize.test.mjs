// Dates are bucketed in the machine's time zone: pin it so the tests mean the same everywhere.
process.env.TZ = 'UTC';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finalize } from '../cli/finalize.mjs';
import { emptyPartial } from '../cli/merge.mjs';

const HOUR = 36e5;

/**
 * A logged session: one entry per hour as [hourKey, messages, engaged ms, cost USD].
 * Tokens are 1,000 output per dollar, so splits are easy to check.
 */
function session(id, hours, { source = 'laptop/default', project = 'app' } = {}) {
  const messages = {};
  const engaged = {};
  const costByDay = {};
  let cost = 0;
  for (const [k, n, ms, usd] of hours) {
    messages[k] = n;
    engaged[k] = ms;
    costByDay[k.slice(0, 10)] = (costByDay[k.slice(0, 10)] || 0) + usd;
    cost += usd;
  }
  const engagedMs = Object.values(engaged).reduce((a, b) => a + b, 0);
  const start = Date.parse(hours[0][0] + ':00:00Z');
  return {
    source,
    start,
    end: start + hours.length * HOUR,
    engagedMs,
    longestStretchMs: engagedMs,
    longestStretchStart: start,
    mainEvents: 10,
    turnMs: 0,
    project,
    prompts: 4,
    interruptions: 0,
    absolutelyRight: 0,
    subagents: 0,
    messages,
    engaged,
    toolsByHour: {},
    usage: { 'claude-opus-4-5': { messages: 10, input: 0, output: cost * 1000, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0, webSearches: 0, fast: 0, costUSD: cost } },
    costByDay,
    tools: { Read: 3 },
    skills: {},
    slash: {},
    exts: { ts: 1 },
    effort: {},
    permissionModes: {},
    linesAdded: 0,
    linesRemoved: 0,
    logged: null,
    id,
  };
}

const partialOf = (sessions, extra = {}) => ({ ...emptyPartial(), sessions: Object.fromEntries(sessions.map((s) => [s.id, s])), ...extra });
const now = new Date('2027-06-01T12:00:00Z');

test('a session across New Year is split between the two years', () => {
  const s = session('nye', [
    ['2025-12-31T22', 30, 0.75 * HOUR, 3],
    ['2026-01-01T09', 10, 0.25 * HOUR, 1],
  ]);
  const y2025 = finalize(partialOf([s]), { year: 2025, now });
  const y2026 = finalize(partialOf([s]), { year: 2026, now });
  assert.equal(y2025.totals.hours, 0.8);
  assert.equal(y2026.totals.hours, 0.3);
  assert.equal(y2025.cost.totalUSD, 3);
  assert.equal(y2026.cost.totalUSD, 1);
  assert.equal(y2025.tokens.output, 3000);
  assert.equal(y2026.tokens.output, 1000);
  // Counts that cannot be split go to the year with most of the messages.
  assert.equal(y2025.totals.sessions, 1);
  assert.equal(y2026.totals.sessions, 0);
  assert.equal(y2026.projects[0].hours, 0.3);
});

/** A stats cache for one source: [date, messages] per day. */
const cache = (days, source = 'laptop/default') => ({
  source,
  lastComputedDate: days[days.length - 1][0],
  firstSessionDate: days[0][0] + 'T09:00:00.000Z',
  dailyActivity: days.map(([date, messageCount]) => ({ date, messageCount, sessionCount: 1 })),
  dailyModelTokens: [],
  modelUsage: {},
});

test('a year known only from the stats cache takes its pace from other years', () => {
  // Logged in 2026: 100 messages in one hour. The 2025 cache has 2,000 messages: about 20 hours.
  const s = session('later', [['2026-03-02T10', 100, HOUR, 1]]);
  const stats = finalize(partialOf([s], { caches: [cache([['2025-06-01', 1000], ['2025-06-02', 1000]])] }), { year: 2025, now });
  assert.equal(stats.totals.hours, 20);
  assert.notEqual(stats.totals.hoursKnown, false);
});

test('with no logged session at all, hours are marked unknown instead of zero', () => {
  const stats = finalize(partialOf([], { caches: [cache([['2025-06-01', 1000], ['2025-06-02', 1000]])] }), { year: 2025, now });
  assert.equal(stats.totals.hoursKnown, false);
  assert.equal(stats.totals.activeDays, 2);
});

test('with no hourly data there is no peak hour, rather than midnight on a Monday', () => {
  const stats = finalize(partialOf([], { caches: [cache([['2025-06-01', 1000]])] }), { year: 2025, now });
  assert.equal(stats.activity.peakHour, null);
  assert.equal(stats.activity.peakWeekday, null);
  const logged = finalize(partialOf([session('s', [['2026-03-02T15', 10, HOUR, 1]])]), { year: 2026, now });
  assert.equal(logged.activity.peakHour, 15);
});

test('complete logs are not reported as a lower bound just because a stats cache exists', () => {
  const s = session('all-there', [['2026-03-02T10', 100, HOUR, 1]]);
  // The cache only knows the day the logs also cover.
  const complete = finalize(partialOf([s], { caches: [cache([['2026-03-02', 100]])] }), { year: 2026, now });
  assert.equal(complete.coverage.prunedHistory, false);
  assert.equal(complete.cost.lowerBound, false);
  // A cache day the logs no longer have: history is incomplete.
  const pruned = finalize(partialOf([s], { caches: [cache([['2026-02-27', 50], ['2026-03-02', 100]])] }), { year: 2026, now });
  assert.equal(pruned.coverage.prunedHistory, true);
  assert.equal(pruned.cost.lowerBound, true);
});

test("sessions from the home folder on two machines are one project after a merge", async () => {
  const { mergePartials } = await import('../cli/merge.mjs');
  const a = partialOf([session('a', [['2026-03-02T10', 10, HOUR, 1]], { source: 'machine-aaaaaa/default', project: '~' })]);
  const b = partialOf([session('b', [['2026-03-03T10', 10, HOUR / 2, 1]], { source: 'machine-bbbbbb/default', project: '~' })]);
  const stats = finalize(mergePartials([a, b]), { year: 2026, now });
  assert.deepEqual(stats.projects.map((p) => [p.name, p.hours, p.sessions]), [['~', 1.5, 2]]);
});
