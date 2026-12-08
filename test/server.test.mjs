import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { CSP, createServer, openBrowser } from '../cli/server.mjs';

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-server-'));
const webDir = path.join(base, 'web');
fs.mkdirSync(webDir);
fs.mkdirSync(path.join(base, 'web-old'));
fs.writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>story</title>');
fs.writeFileSync(path.join(base, 'web-old', 'secret.txt'), 'not for you');

let server;
let port;
before(async () => {
  server = createServer({ hello: 'stats' }, webDir);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
});
after(() => {
  server.close();
  fs.rmSync(base, { recursive: true, force: true });
});

/** A raw request, so the path is sent exactly as written. */
function request(urlPath, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: urlPath, method, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('serves the story and the stats', async () => {
  assert.equal((await request('/')).status, 200);
  assert.deepEqual(JSON.parse((await request('/api/stats')).body), { hello: 'stats' });
});

test('a malformed path gets a 400 and the server keeps running', async () => {
  assert.equal((await request('/%E0%A4%A')).status, 400);
  assert.equal((await request('/')).status, 200);
});

test('files outside the web folder are never served, sibling folders included', async () => {
  assert.equal((await request('/..%2Fweb-old%2Fsecret.txt')).status, 404);
  assert.equal((await request('/..%2F..%2Fetc%2Fpasswd')).status, 404);
});

test('requests for another host name are refused (DNS rebinding)', async () => {
  for (const host of ['evil.example', `evil.example:${port}`, `127.0.0.1.evil.example:${port}`, '127.0.0.1']) {
    assert.equal((await request('/api/stats', { headers: { host } })).status, 403, host);
  }
  assert.equal((await request('/api/stats', { headers: { host: `localhost:${port}` } })).status, 200);
});

test('only GET and HEAD are answered, and never with CORS headers', async () => {
  assert.equal((await request('/api/stats', { method: 'POST' })).status, 405);
  assert.equal((await request('/api/stats', { method: 'HEAD' })).status, 200);
  const res = await request('/api/stats', { headers: { origin: 'https://evil.example' } });
  assert.equal(Object.keys(res.headers).filter((h) => h.startsWith('access-control-')).length, 0);
});

test('responses carry nosniff and no-referrer; the API is not cached; the page has a CSP', async () => {
  const api = await request('/api/stats');
  const page = await request('/');
  for (const res of [api, page, await request('/missing')]) {
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['referrer-policy'], 'no-referrer');
  }
  assert.equal(api.headers['cache-control'], 'no-store');
  assert.equal(page.headers['content-security-policy'], CSP);
  assert.match(CSP, /default-src 'none'/);
  assert.doesNotMatch(CSP, /https?:|\*|unsafe/);
});

test('a missing browser opener does not crash the process', async () => {
  openBrowser('http://127.0.0.1:1/', ['claude-yearbook-no-such-opener', []]);
  // An unhandled 'error' event would throw as an uncaught exception here.
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(true);
});
