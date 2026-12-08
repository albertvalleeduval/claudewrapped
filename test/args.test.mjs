import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseArgs } from '../cli/args.mjs';

test('valid options are read', () => {
  const a = parseArgs(['--year', '2025', '--port', '8080', '--dir', 'a', '--dir', 'b', '--merge', 'x.json', 'y.json', '--no-open']);
  assert.equal(a.error, undefined);
  assert.equal(a.year, 2025);
  assert.equal(a.port, 8080);
  assert.deepEqual(a.dirs, ['a', 'b']);
  assert.deepEqual(a.merge, ['x.json', 'y.json']);
  assert.equal(a.open, false);
  assert.equal(parseArgs(['--year', 'all']).year, 'all');
});

test('a bad year is refused', () => {
  for (const v of ['26', '20261', 'last', 'NaN']) assert.match(parseArgs(['--year', v]).error, /--year takes a four-digit year/, v);
});

test('a bad port is refused', () => {
  for (const v of ['0', '65536', '-1', 'http', '80.5']) assert.match(parseArgs(['--port', v]).error, /--port takes a number from 1 to 65535/, v);
});

test('missing values and unknown flags are reported', () => {
  assert.match(parseArgs(['--year']).error, /--year needs a value/);
  assert.match(parseArgs(['--port', '--no-open']).error, /--port needs a value/);
  assert.match(parseArgs(['--merge']).error, /--merge needs at least one file/);
  assert.match(parseArgs(['--roast']).error, /Unknown option: --roast/);
});
