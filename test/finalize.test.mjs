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
