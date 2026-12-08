import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openBrowser } from '../cli/server.mjs';

test('a missing browser opener does not crash the process', async () => {
  openBrowser('http://127.0.0.1:1/', ['claude-yearbook-no-such-opener', []]);
  // An unhandled 'error' event would throw as an uncaught exception here.
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(true);
});
