// Run with `npm test` (Node 22.18+ or 23.6+ runs the TypeScript module directly).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDMARKS, formatHeight, paperHeight } from '../web/src/lib/paper.ts';

const kindsInOrder = ['books', ...LANDMARKS.map((l) => l.kind)];

test('every size from 1e5 to 1e12 tokens gets a sensible phrase', () => {
  let lastIndex = -1;
  let lastMeters = -1;
  for (let e = 5; e <= 12; e += 0.125) {
    const tokens = 10 ** e;
    const p = paperHeight(tokens);
    assert.ok(p.meters > lastMeters, 'height grows with tokens');
    lastMeters = p.meters;
    assert.match(p.phrase, /^[a-z]/, `phrase for ${tokens}`);
    assert.doesNotMatch(p.phrase, /undefined|NaN|Infinity/);
    if (p.landmark) {
      // The stack is at least nearly as tall as the landmark it is compared with...
      assert.ok(p.ratio >= 0.8, `ratio ${p.ratio} for ${tokens}`);
      // ...and is not compared with a smaller landmark when a bigger one is close.
      const next = LANDMARKS[LANDMARKS.indexOf(p.landmark) + 1];
      if (next) assert.ok(p.meters < next.m * 0.8, `${tokens} should move up to ${next.name}`);
      if (!p.landmark.times) assert.ok(p.phrase.endsWith(p.landmark.name), `${p.phrase} names ${p.landmark.name}`);
    }
    // Landmarks only ever move up the scale as the count grows.
    const index = kindsInOrder.indexOf(p.kind) + (p.landmark ? LANDMARKS.indexOf(p.landmark) : 0);
    assert.ok(index >= lastIndex, `landmark order at ${tokens}`);
    lastIndex = index;
  }
});

test('small users are not compared with monuments', () => {
  assert.equal(paperHeight(1e5).phrase, 'about one paperback novel');
  assert.equal(paperHeight(1e5).height, '2.5 cm');
  const two = paperHeight(2e6);
  assert.equal(two.height, '50 cm');
  assert.equal(two.landmark?.name, 'a coffee mug');
  assert.equal(two.phrase, 'five times as tall as a coffee mug');
  assert.equal(paperHeight(8e6).landmark?.name, 'a person');
  assert.equal(paperHeight(2e7).landmark?.name, 'a giraffe');
  assert.equal(paperHeight(5e7).landmark?.name, 'a two-storey house');
  assert.equal(paperHeight(1.5e8).landmark?.name, 'a lighthouse');
});

test('big users reach mountains, the sky and orbit', () => {
  assert.equal(paperHeight(4e8).landmark?.name, 'the Statue of Liberty');
  assert.equal(paperHeight(3.17e10).phrase, 'nearly as tall as Everest');
  assert.equal(paperHeight(3.17e10).height, '7.9 km');
  assert.equal(paperHeight(4e11).phrase, 'up to the edge of space');
  assert.equal(paperHeight(5e10).phrase, 'higher than airliners cruise');
  assert.equal(paperHeight(1e11).phrase, 'twice as high as airliners cruise');
  assert.equal(paperHeight(1e12).landmark?.name, 'the edge of space');
  assert.equal(paperHeight(1e12).phrase, 'three times the distance to the edge of space');
  assert.equal(paperHeight(1.7e12).landmark?.name, 'the International Space Station');
});

test('heights read naturally', () => {
  assert.equal(formatHeight(0.025), '2.5 cm');
  assert.equal(formatHeight(4.25), '4.3 m');
  assert.equal(formatHeight(48.2), '48 m');
  assert.equal(formatHeight(7925), '7.9 km');
  assert.equal(formatHeight(250000), '250 km');
});
