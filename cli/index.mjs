#!/usr/bin/env node
// claude-wrapped: reads local Claude Code logs, computes aggregates, and plays
// them back as a story in your browser. Nothing is uploaded anywhere.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collectDir, defaultDirs, dirLabel, readCleanupDays, readStatsCache } from './collect.mjs';
import { coverageReport } from './coverage.mjs';
import { finalize } from './finalize.mjs';
import { githubCalendar } from './github.mjs';
import { scanCommits } from './git.mjs';
import { assertPartial, emptyPartial, mergePartials } from './merge.mjs';

const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

const HELP = `claude-yearbook ${VERSION}: your year with Claude, computed locally.
Unofficial, not affiliated with or endorsed by Anthropic.

Usage: npx claude-yearbook [options]

Sources
  --dir <path>          A Claude Code config folder (the one holding projects/).
                        Repeatable. Default: ~/.claude and $CLAUDE_CONFIG_DIR.
  --label <name>        Name for this machine in exports (default: hostname)
  --no-git              Do not count your git commits (read with your local git)
  --github              Also fetch your GitHub contribution calendar through a
                        signed-in gh CLI. Off by default: the only option that
                        contacts a server, and only GitHub's, with your own login.

Several machines
  --export <file>       Write this machine's aggregates (no content) and exit
  --merge <file...>     Add aggregates exported on other machines
  --no-local            With --merge: only use the given files

Output
  --year <yyyy|all>     Year to summarise (default: current year)
  --json <file>         Write the final stats to a JSON file
  --no-open             Do not open the browser: print the link only (with --json,
                        just write the file and exit)
  --port <n>            Port for the local server (default: 4517, or the next free one)
  -v, --version         Print the version
  -h, --help            Show this help
`;

function parseArgs(argv) {
  const a = { year: new Date().getFullYear(), open: true, port: 4517, dirs: [], merge: [], local: true, git: true, github: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = () => argv[++i];
    if (k === '-h' || k === '--help') a.help = true;
    else if (k === '-v' || k === '--version') a.version = true;
    else if (k === '--year') {
      const v = next();
      a.year = v === 'all' ? 'all' : Number(v);
    } else if (k === '--dir' || k === '--claude-dir') a.dirs.push(next());
    else if (k === '--label') a.label = next();
    else if (k === '--export') a.export = next();
    else if (k === '--merge') {
      while (argv[i + 1] && !argv[i + 1].startsWith('--')) a.merge.push(argv[++i]);
    } else if (k === '--no-local') a.local = false;
    else if (k === '--no-git') a.git = false;
    else if (k === '--github') a.github = true;
    else if (k === '--no-github') a.github = false;
    else if (k === '--json') a.json = next();
    else if (k === '--no-open') a.open = false;
    else if (k === '--port') a.port = Number(next());
    else {
      console.error(`Unknown option: ${k}`);
      a.help = true;
    }
  }
  return a;
}

const log = (...m) => console.error(...m);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

async function collectLocal(args) {
  const dirs = [...new Set([...defaultDirs(), ...args.dirs.map((d) => path.resolve(d))])];
  const machine = (args.label || os.hostname() || 'machine').toLowerCase();
  const partial = emptyPartial();
  const usedLabels = new Set();
  for (const dir of dirs) {
    if (!fs.existsSync(path.join(dir, 'projects'))) {
      log(`Skipping ${dir}: no projects/ folder.`);
      continue;
    }
    let label = `${machine}/${dirLabel(dir)}`;
    while (usedLabels.has(label)) label += '+';
    usedLabels.add(label);
    const progress = process.stderr.isTTY ? (d, t) => process.stderr.write(`\rReading ${label} ... ${d}/${t} files`) : undefined;
    const started = Date.now();
    const { sessions, stats } = await collectDir(dir, label, progress);
    if (progress) process.stderr.write('\n');
    log(`${label}: ${plural(Object.keys(sessions).length, 'session')} from ${stats.files} files in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    Object.assign(partial.sessions, sessions);
    partial.sources.push({ label, ...stats, cleanupPeriodDays: readCleanupDays(dir) });
    const cache = readStatsCache(dir, label);
    if (cache) partial.caches.push(cache);
  }

  const year = args.year === 'all' ? new Date().getFullYear() : args.year;
  const roots = new Set();
  for (const s of Object.values(partial.sessions)) {
    for (const r of s._repoRoots || []) roots.add(r);
    delete s._repoRoots; // full paths never leave this process
  }
  if (args.git) {
    const since = args.year === 'all' ? '2000-01-01' : `${year}-01-01`;
    const g = scanCommits([...roots], { since, until: `${year}-12-31` });
    partial.commits = g.commits;
    partial.gitRepos = g.repos;
    log(`git: ${Object.keys(g.commits).length} of your commits in ${g.repos} repositories`);
  }
  if (args.github) {
    partial.github = githubCalendar(year);
    if (partial.github) log(`GitHub: ${partial.github.total} contributions in ${year}`);
  }
  return partial;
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

function serve(stats, port, open = true) {
  const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/web');
  if (!fs.existsSync(path.join(webDir, 'index.html'))) {
    log('The web app is not built. Run `npm run build` first.');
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
  // Loopback only: the page is never reachable from the network.
  let tries = 0;
  const listen = (p) => server.listen(p, '127.0.0.1');
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && tries < 20) {
      tries++;
      listen(port + tries);
      return;
    }
    log(err.code === 'EADDRINUSE' ? `Ports ${port} to ${port + tries} are all in use. Try --port <n>.` : err.message);
    process.exit(1);
  });
  server.on('listening', () => {
    const p = server.address().port;
    const link = `http://127.0.0.1:${p}/?data=api`;
    if (p !== port) log(`Port ${port} is in use, using ${p} instead.`);
    log(['', `Your story is ready at ${link}`, open ? 'Opening it in your browser. Press Ctrl+C to stop.' : 'Press Ctrl+C to stop.'].join('\n'));
    if (open) openBrowser(link);
  });
  const stop = () => {
    log('\nStopped. Nothing was kept running.');
    server.close();
    process.exit(0);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  listen(port);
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

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.version) {
    console.log(VERSION);
    return;
  }
  if (args.help) {
    console.log(HELP);
    return;
  }
  const parts = [];
  if (args.local || !args.merge.length) parts.push(await collectLocal(args));
  for (const f of args.merge) parts.push(assertPartial(JSON.parse(fs.readFileSync(f, 'utf8')), f));
  const partial = parts.length === 1 ? parts[0] : mergePartials(parts);

  if (args.export) {
    writeJson(args.export, partial);
    log(`Aggregates written to ${args.export} (${plural(Object.keys(partial.sessions).length, 'session')}). No message content is included.`);
    return;
  }
  if (!Object.keys(partial.sessions).length && !partial.caches.length) {
    log(
      [
        '',
        'No Claude Code activity found.',
        'claude-yearbook reads the logs Claude Code keeps in ~/.claude/projects (or $CLAUDE_CONFIG_DIR).',
        'Use Claude Code for a while, or point to another config folder with --dir <path>.',
      ].join('\n'),
    );
    process.exitCode = 1;
    return;
  }
  const stats = finalize(partial, { year: args.year });
  log(['', ...coverageReport(stats)].join('\n'));
  if (!stats.totals.activeDays) {
    log(`\nNo activity in ${args.year}. Try --year all, or another year with --year <yyyy>.`);
    process.exitCode = 1;
    return;
  }
  if (args.json) {
    writeJson(args.json, stats);
    log(`Stats written to ${args.json}`);
  }
  // --no-open still serves the story, without opening a browser; --json alone just writes the file.
  if (args.open || !args.json) serve(stats, args.port, args.open);
}

main().catch((err) => {
  log(err?.message || err);
  process.exit(1);
});
