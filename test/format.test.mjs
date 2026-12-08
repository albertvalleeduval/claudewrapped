import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration, timeSpent } from '../web/src/lib/format.ts';

test('durations read naturally at every size', () => {
  assert.deepEqual(duration(0.2), { n: 12, short: 'min', long: 'minutes' });
  assert.deepEqual(duration(1 / 60), { n: 1, short: 'min', long: 'minute' });
  assert.deepEqual(duration(1.2), { n: 1, short: 'h', long: 'hour' });
  assert.deepEqual(duration(470.4), { n: 470, short: 'h', long: 'hours' });
});

test('time spent falls back to active days when hours are unknown', () => {
  assert.deepEqual(timeSpent({ hours: 0, activeDays: 41, hoursKnown: false }), { n: 41, short: 'days', long: 'days' });
  assert.equal(timeSpent({ hours: 3.4, activeDays: 2 }).long, 'hours');
});
