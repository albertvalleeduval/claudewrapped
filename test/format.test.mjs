import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeDaysIn, duration, postText, projectLabel, timeSpent } from '../web/src/lib/format.ts';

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

test('the year grid caption counts the days of the year it shows', () => {
  const daily = [
    { date: '2025-12-30', messages: 4 },
    { date: '2026-01-02', messages: 9 },
    { date: '2026-01-03', messages: 0 },
  ];
  assert.equal(activeDaysIn(daily, 2026), 1);
  assert.equal(activeDaysIn(daily, 2025), 1);
});

test('the share text uses the same duration wording as the story', () => {
  const stats = (totals) => ({
    year: 2026,
    totals: { activeDays: 1, longestStreak: { days: 1 }, ...totals },
    favourite: { model: { label: 'Sonnet 4.5' } },
    archetype: { name: 'The Builder' },
  });
  assert.match(postText(stats({ hours: 0.2 })), /: 12 minutes, a 1-day streak, mostly Sonnet 4.5\./);
  assert.match(postText(stats({ hours: 1.2 })), /: 1 hour,/);
  assert.match(postText(stats({ hours: 1234.4 })), /: 1,234 hours,/);
  assert.doesNotMatch(postText(stats({ hours: 0.2 })), /0 hours/);
});

test('the home-folder bucket reads Home folder, names shown or hidden', () => {
  assert.equal(projectLabel('~', 0, false), 'Home folder');
  assert.equal(projectLabel('~', 0, true), 'Home folder');
  assert.equal(projectLabel('my-app', 1, false), 'my-app');
  assert.equal(projectLabel('my-app', 1, true), 'Project B');
});
