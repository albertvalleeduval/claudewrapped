import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyPartial, mergePartials } from '../cli/merge.mjs';

const cache = (lastComputedDate, days) => ({
  source: 'laptop/default',
  lastComputedDate,
  firstSessionDate: '2026-01-05T09:00:00.000Z',
  dailyActivity: days.map((date) => ({ date, messageCount: 100, sessionCount: 1 })),
  dailyModelTokens: [],
  modelUsage: {},
});

test('merging an export with the machine it came from keeps one stats cache, the newest', () => {
  const exported = { ...emptyPartial(), caches: [cache('2026-11-01', ['2026-10-30', '2026-11-01'])] };
  const local = { ...emptyPartial(), caches: [cache('2026-11-20', ['2026-10-30', '2026-11-01', '2026-11-20'])] };
  for (const parts of [[exported, local], [local, exported]]) {
    const merged = mergePartials(parts);
    assert.equal(merged.caches.length, 1);
    assert.equal(merged.caches[0].lastComputedDate, '2026-11-20');
  }
});

test('caches from different sources are all kept', () => {
  const other = { ...cache('2026-11-01', ['2026-11-01']), source: 'server/default' };
  const merged = mergePartials([{ ...emptyPartial(), caches: [cache('2026-11-01', ['2026-11-01'])] }, { ...emptyPartial(), caches: [other] }]);
  assert.equal(merged.caches.length, 2);
});
