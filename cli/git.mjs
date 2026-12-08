// Counts the user's own git commits in repositories found on this machine.
// Read-only: only runs `git config` and `git log`. Keeps commit hashes (for
// de-duplication across machines), author dates, a "co-authored by Claude" flag
// and the repository folder name. Never commit messages or file contents.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOME = os.homedir();
/** Common places people keep repositories, scanned a few levels deep. */
const DEV_FOLDERS = ['Desktop', 'dev', 'code', 'Code', 'projects', 'Projects', 'src', 'repos', 'git', 'work', 'Documents/GitHub', 'Documents/dev'];
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.venv', 'venv', '__pycache__', 'target', 'vendor', '.cache', 'AppData', '.claude']);
const MAX_REPOS = 600;

function git(cwd, args) {
  try {
    // Repositories come from paths seen in the logs: keep git's own ownership
    // check (no safe.directory override) and never start helper programs.
    return execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'log.showSignature=false', ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    });
  } catch {
    return '';
  }
}

export function gitAvailable() {
  return git(HOME, ['--version']).startsWith('git version');
}

/** Repositories under the common dev folders (depth 3). */
export function findDevRepos(extraRoots = []) {
  const found = new Set();
  const walk = (dir, depth) => {
    if (found.size >= MAX_REPOS || depth < 0) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    if (entries.some((e) => e.name === '.git')) {
      found.add(dir);
      // Keep going: nested repositories and worktrees are common in dev folders.
    }
    for (const e of entries) {
      if (!e.isDirectory() || SKIP_DIRS.has(e.name) || e.name.startsWith('.')) continue;
      walk(path.join(dir, e.name), depth - 1);
    }
  };
  for (const rel of DEV_FOLDERS) {
    const d = path.join(HOME, rel);
    if (fs.existsSync(d)) walk(d, rel === 'Desktop' ? 1 : 3);
  }
  for (const d of extraRoots) if (fs.existsSync(d)) walk(d, 3);
  return [...found];
}

/**
 * @param {string[]} repoRoots repositories touched by Claude sessions
 * @param {{since: string, until: string, extraRoots?: string[]}} opts dates as YYYY-MM-DD
 */
export function scanCommits(repoRoots, opts) {
  if (!gitAvailable()) return { repos: 0, commits: {}, identities: 0 };
  const repos = [...new Set([...repoRoots, ...findDevRepos(opts.extraRoots)])];

  // Who is "me": global identity plus each repo's local identity.
  const emails = new Set();
  const names = new Set();
  const addIdentity = (cwd) => {
    const e = git(cwd, ['config', 'user.email']).trim().toLowerCase();
    const n = git(cwd, ['config', 'user.name']).trim();
    if (e) emails.add(e);
    if (n) names.add(n);
  };
  addIdentity(HOME);
  for (const r of repos) addIdentity(r);

  const SEP = '\x1f';
  const rows = [];
  for (const repo of repos) {
    const out = git(repo, [
      'log',
      '--all',
      '--no-merges',
      `--since=${opts.since}T00:00:00`,
      `--until=${opts.until}T23:59:59`,
      `--format=%H${SEP}%aI${SEP}%ae${SEP}%an${SEP}%(trailers:key=Co-authored-by,valueonly,separator=;)`,
    ]);
    for (const line of out.split('\n')) {
      if (!line) continue;
      const [hash, date, email, name, co] = line.split(SEP);
      rows.push({ hash, date, email: (email || '').toLowerCase(), name, co: co || '', repo: path.basename(repo) });
    }
  }
  // Same author name with another address (laptop vs work email): also me.
  for (const r of rows) if (names.has(r.name) && r.email) emails.add(r.email);

  /** @type {Record<string, {t: string, co: boolean, repo: string}>} */
  const commits = {};
  for (const r of rows) {
    if (!emails.has(r.email) && !names.has(r.name)) continue;
    if (commits[r.hash]) continue;
    commits[r.hash] = { t: r.date, co: /claude|anthropic/i.test(r.co), repo: r.repo };
  }
  return { repos: repos.length, commits, identities: emails.size };
}
