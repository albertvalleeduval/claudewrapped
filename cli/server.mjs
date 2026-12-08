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

/**
 * The page may load only its own scripts, styles and fonts. Images and
 * fetches also allow data: and blob:, which the share exports draw with, and
 * html-to-image sets a same-origin <base> while it embeds the fonts.
 */
export const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' data: blob:",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

const COMMON = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };

/** An http.Server serving `webDir` and the stats; call .listen() on it. */
export function createServer(stats, webDir) {
  const root = path.resolve(webDir) + path.sep;
  return http.createServer((req, res) => {
    // DNS rebinding: a website that points its own domain at 127.0.0.1 can make
    // the browser talk to this server, but the Host header still names that
    // domain. Only our own address is answered. No CORS headers are ever sent.
    const port = req.socket.localPort;
    if (req.headers.host !== `127.0.0.1:${port}` && req.headers.host !== `localhost:${port}`) {
      res.writeHead(403, COMMON).end('Forbidden');
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...COMMON, allow: 'GET, HEAD' }).end('Method not allowed');
      return;
    }
    let rel;
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      if (url.pathname === '/api/stats') {
        res.writeHead(200, { ...COMMON, 'content-type': MIME['.json'], 'cache-control': 'no-store' });
        res.end(JSON.stringify(stats));
        return;
      }
      rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    } catch {
      res.writeHead(400, COMMON).end('Bad request');
      return;
    }
    const file = path.resolve(root, rel);
    // The separator matters: a bare prefix check would also accept a sibling folder (dist/web-old).
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, COMMON).end('Not found');
      return;
    }
    const ext = path.extname(file);
    res.writeHead(200, { ...COMMON, 'content-type': MIME[ext] || 'application/octet-stream', ...(ext === '.html' && { 'content-security-policy': CSP }) });
    // A file that vanishes mid-response ends that response, not the server.
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}

/** The platform's "open this URL" command, as argv. */
function opener(url) {
  // The URL handler opens the default browser without going through cmd's
  // parser. explorer.exe is not an option: it ignores URLs with a query string.
  if (process.platform === 'win32') return ['rundll32.exe', ['url.dll,FileProtocolHandler', url]];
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
