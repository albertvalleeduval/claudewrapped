// The local server that plays the story: the built web app plus /api/stats,
// on the loopback interface only.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};

/** An http.Server serving `webDir` and the stats; call .listen() on it. */
export function createServer(stats, webDir) {
  const root = path.resolve(webDir) + path.sep;
  return http.createServer((req, res) => {
    let rel;
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      if (url.pathname === '/api/stats') {
        res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' });
        res.end(JSON.stringify(stats));
        return;
      }
      rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    } catch {
      res.writeHead(400).end('Bad request');
      return;
    }
    const file = path.resolve(root, rel);
    // The separator matters: a bare prefix check would also accept a sibling folder (dist/web-old).
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
}

/** The platform's "open this URL" command, as argv. */
function opener(url) {
  if (process.platform === 'win32') return ['cmd', ['/c', 'start', '', url]];
  return [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
}

export function openBrowser(url, [cmd, args] = opener(url)) {
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true });
    // A missing opener (xdg-open in WSL, a container or over SSH) fails
    // asynchronously; without a listener that error would crash the CLI.
    child.on('error', () => {});
    child.unref();
  } catch {
    /* the link is printed anyway */
  }
}
