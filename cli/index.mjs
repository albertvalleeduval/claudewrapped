#!/usr/bin/env node
// claude-wrapped: reads local Claude Code logs, computes aggregates, and plays
// them back as a story in your browser. Nothing leaves your machine.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collectClaudeCode, defaultClaudeDir } from './claude-code.mjs';

const HELP = `claude-wrapped: your year with Claude, computed locally.

Usage: npx claude-wrapped [options]

Options
  --year <yyyy|all>     Year to summarise (default: current year)
  --claude-dir <path>   Claude Code config folder (default: ~/.claude or $CLAUDE_CONFIG_DIR)
  --json <file>         Write the aggregates to a JSON file
  --no-open             Do not start the local server or open the browser
  --port <n>            Port for the local server (default: 4517)
  --claude-ai <zip>     Also read a claude.ai data export (not implemented yet)
  --roast               Ask your own \`claude -p\` for a short portrait (not implemented yet)
  -h, --help            Show this help
`;

function parseArgs(argv) {
  const a = { year: new Date().getFullYear(), open: true, port: 4517 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = () => argv[++i];
    if (k === '-h' || k === '--help') a.help = true;
    else if (k === '--year') {
      const v = next();
      a.year = v === 'all' ? 'all' : Number(v);
    } else if (k === '--claude-dir') a.claudeDir = next();
    else if (k === '--json') a.json = next();
    else if (k === '--no-open') a.open = false;
    else if (k === '--port') a.port = Number(next());
    else if (k === '--claude-ai') a.claudeAi = next();
    else if (k === '--roast') a.roast = true;
    else {
      console.error(`Unknown option: ${k}`);
      a.help = true;
    }
  }
  return a;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};

function serve(stats, port) {
  const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/web');
  if (!fs.existsSync(path.join(webDir, 'index.html'))) {
    console.error('The web app is not built. Run `npm run build` first.');
    process.exit(1);
  }
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname === '/api/stats') {
      res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' });
      res.end(JSON.stringify(stats));
      return;
    }
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = path.resolve(webDir, rel);
    if (!file.startsWith(webDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  // Bind to loopback only: the page is never reachable from the network.
  server.listen(port, '127.0.0.1', () => {
    const link = `http://127.0.0.1:${port}/?data=api`;
    console.log(`\nYour story is ready at ${link}\nPress Ctrl+C to stop.`);
    openBrowser(link);
  });
}

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).unref();
  } catch {
    /* the link is printed anyway */
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }
  if (args.claudeAi) console.warn('Note: --claude-ai is not implemented yet, ignoring.');
  if (args.roast) console.warn('Note: --roast is not implemented yet, ignoring.');

  const claudeDir = args.claudeDir || defaultClaudeDir();
  process.stdout.write(`Reading Claude Code logs in ${claudeDir} ...`);
  const started = Date.now();
  const stats = await collectClaudeCode({
    claudeDir,
    year: args.year,
    onProgress: !process.stdout.isTTY ? undefined : (d, t) => process.stdout.write(`\rReading Claude Code logs ... ${d}/${t} files`),
  });
  console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)} s.`);

  if (args.json) {
    fs.mkdirSync(path.dirname(path.resolve(args.json)), { recursive: true });
    fs.writeFileSync(args.json, JSON.stringify(stats, null, 2));
    console.log(`Aggregates written to ${args.json}`);
  }
  if (args.open) serve(stats, args.port);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
