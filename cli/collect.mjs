// Collects a "partial" from local Claude Code config folders: per-session
// aggregates (counts, durations, token usage, tool names) plus the stats cache.
// A partial never contains message content or full paths, only folder basenames
// for project names. Partials from several machines can be merged (merge.mjs)
// before being turned into the final stats (finalize.mjs).

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { messageCost } from './pricing.mjs';

export const PARTIAL_KIND = 'claude-wrapped-partial';
export const PARTIAL_VERSION = 2;

/** Records we never need: skipped before JSON.parse to keep the scan fast. */
const SKIP_TYPES = new Set([
  'api-request',
  'api-request-blob',
  'api-request-shape',
  'api-request-route',
  'data-flow-records',
  'data-flow-incomplete',
  'file-history-snapshot',
  'file-history-delta',
  'atis-latch',
  'attachment',
  'last-prompt',
]);
const HEAD_TYPE = /^\{\s*"type"\s*:\s*"([^"]+)"/;

/** A gap longer than this between two events of a session is treated as idle time. */
export const IDLE_GAP_MS = 10 * 60 * 1000;
const ABSOLUTELY_RIGHT = /you(?:'|’)re absolutely right/gi;
const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'Write', 'NotebookEdit', 'str_replace_based_edit_tool']);

const HOME = os.homedir();
const normPath = (s) => s.replace(/[\\/]+$/, '').toLowerCase();
const isHome = (p) => normPath(p) === normPath(HOME);
const inc = (obj, key, by = 1) => {
  obj[key] = (obj[key] || 0) + by;
};
/** A count or amount read from a log: anything but a plausible non-negative number counts as 0. */
const num = (v) => (Number.isFinite(v) && v > 0 && v < 1e9 ? v : 0);
const lineCount = (s) => (typeof s === 'string' && s.length ? s.split('\n').length : 0);
/** UTC hour bucket, e.g. "2026-11-04T14". */
const hourKey = (t) => new Date(t).toISOString().slice(0, 13);

/** Default config folders: ~/.claude and $CLAUDE_CONFIG_DIR when set. */
export function defaultDirs() {
  const dirs = [path.join(HOME, '.claude')];
  if (process.env.CLAUDE_CONFIG_DIR) dirs.push(process.env.CLAUDE_CONFIG_DIR);
  return [...new Set(dirs.map((d) => path.resolve(d)))].filter((d) => fs.existsSync(path.join(d, 'projects')));
}

/**
 * Default name for this machine in source labels and exports: a short hash of
 * the hostname, stable from run to run (so merges line up) but not the name itself.
 */
export function machineLabel(hostname = os.hostname()) {
  return `machine-${createHash('sha256').update(hostname.toLowerCase()).digest('hex').slice(0, 6)}`;
}

/** Short, path-free label for a config folder: "default" for ~/.claude, else its name. */
export function dirLabel(dir) {
  const base = path.basename(path.resolve(dir));
  if (base === '.claude') return path.resolve(dir) === path.join(HOME, '.claude') ? 'default' : path.basename(path.dirname(dir)) || 'claude';
  return base.replace(/^\./, '');
}

function listJsonl(dir) {
  const out = [];
  const walk = (d) => {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile() && e.name.endsWith('.jsonl')) out.push(p);
    }
  };
  walk(dir);
  return out;
}

/**
 * The main working tree of the repository whose .git entry sits in `dir`.
 * In a linked worktree (Claude Code makes them under .claude/worktrees/) .git
 * is a file pointing into the main repository's .git/worktrees/<name>, which
 * holds a `commondir` back to that .git. A submodule's .git file has no
 * commondir: it is a repository of its own and keeps its folder.
 */
function mainWorkTree(dir) {
  const dotGit = path.join(dir, '.git');
  if (!fs.statSync(dotGit).isFile()) return dir;
  const gitdir = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(dotGit, 'utf8'))?.[1].trim();
  if (!gitdir) return dir;
  const commondirFile = path.join(path.resolve(dir, gitdir), 'commondir');
  if (!fs.existsSync(commondirFile)) return dir;
  const common = path.resolve(path.resolve(dir, gitdir), fs.readFileSync(commondirFile, 'utf8').trim());
  return path.basename(common) === '.git' ? path.dirname(common) : dir;
}

/** Main working tree of the nearest repository above `file`, or null. Memoised per folder. */
const gitRootCache = new Map();
export function gitRoot(start, isDir = false) {
  let dir = isDir ? start : path.dirname(start);
  const visited = [];
  let found = null;
  while (true) {
    if (gitRootCache.has(dir)) {
      found = gitRootCache.get(dir);
      break;
    }
    visited.push(dir);
    if (isHome(dir)) break;
    try {
      if (fs.existsSync(path.join(dir, '.git'))) {
        found = mainWorkTree(dir);
        break;
      }
    } catch {
      /* unreadable: keep walking */
    }
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  for (const v of visited) gitRootCache.set(v, found);
  return found;
}

function newSession(id, source) {
  return {
    id,
    source,
    cwd: null,
    times: [],
    touched: {},
    prompts: 0,
    interruptions: 0,
    absolutelyRight: 0,
    subagents: 0,
    messages: {},
    usage: {},
    costByDay: {},
    tools: {},
    toolHours: {},
    skills: {},
    slash: {},
    exts: {},
    effort: {},
    permissionModes: {},
    linesAdded: 0,
    linesRemoved: 0,
    turnMs: 0,
    logged: null,
  };
}

/** Text of a user message, or null when it is a tool result. */
function userText(message) {
  const c = message?.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    if (c.some((b) => b?.type === 'tool_result')) return null;
    const parts = c.filter((b) => b?.type === 'text').map((b) => b.text || '');
    return parts.length ? parts.join('\n') : null;
  }
  return null;
}

/**
 * Scans one config folder.
 * @param {string} dir config folder (the one that contains projects/)
 * @param {string} source label stored with every session
 * @param {(done:number,total:number)=>void} [onProgress]
 */
export async function collectDir(dir, source, onProgress) {
  const files = listJsonl(path.join(dir, 'projects'));
  /** @type {Record<string, ReturnType<typeof newSession>>} */
  const sessions = {};
  const seenMsg = new Set();
  const seenTool = new Set();
  const stats = { files: files.length, lines: 0, badLines: 0, badFiles: 0, subagentFiles: 0 };
  const get = (id) => (sessions[id] ||= newSession(id, source));

  let done = 0;
  for (const file of files) {
    const isSubagentFile = /[\\/]subagents[\\/]/.test(file);
    let countedSubagent = false;
    if (isSubagentFile) stats.subagentFiles++;
    // One unreadable or vanished file never aborts the run.
    try {
      const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
      for await (const line of rl) {
        stats.lines++;
        if (!line) continue;
        const head = HEAD_TYPE.exec(line.slice(0, 64));
        if (head && SKIP_TYPES.has(head[1])) continue;
        let r;
        try {
          r = JSON.parse(line);
        } catch {
          stats.badLines++;
          continue;
        }
        if (!r || typeof r !== 'object' || !r.sessionId) continue;
        const type = r.type;
        const s = get(r.sessionId);
        if (isSubagentFile && !countedSubagent) {
          s.subagents++;
          countedSubagent = true;
        }

        if (type === 'cost-state') {
          // Cumulative per session: keep the largest snapshot.
          if (!s.logged || num(r.totalCostUSD) >= s.logged.costUSD) {
            s.logged = { costUSD: num(r.totalCostUSD), linesAdded: num(r.totalLinesAdded), linesRemoved: num(r.totalLinesRemoved) };
          }
          continue;
        }
        if (type === 'permission-mode' && r.permissionMode) {
          inc(s.permissionModes, r.permissionMode);
          continue;
        }
        if (type === 'system' && r.subtype === 'turn_duration' && typeof r.durationMs === 'number') {
          s.turnMs += num(r.durationMs);
          continue;
        }
        if (type !== 'user' && type !== 'assistant') continue;

        const t = typeof r.timestamp === 'string' ? Date.parse(r.timestamp) : NaN;
        if (!Number.isFinite(t)) continue;
        const sidechain = isSubagentFile || r.isSidechain === true;
        const hk = hourKey(t);
        // "messages" counts every user/assistant record, like stats-cache.json does.
        inc(s.messages, hk);
        if (!sidechain) {
          s.times.push(t);
          if (!s.cwd && typeof r.cwd === 'string' && r.cwd) s.cwd = r.cwd;
        }

        if (type === 'assistant') {
          const m = r.message || {};
          const model = m.model;
          const msgId = m.id || r.uuid;
          const firstSight = msgId && !seenMsg.has(msgId);
          if (firstSight) seenMsg.add(msgId);
          if (firstSight && model && model !== '<synthetic>') {
            const u = m.usage && typeof m.usage === 'object' ? m.usage : {};
            const cw = u.cache_creation && typeof u.cache_creation === 'object' ? u.cache_creation : {};
            const w1h = num(cw.ephemeral_1h_input_tokens);
            const w5m = cw.ephemeral_5m_input_tokens != null ? num(cw.ephemeral_5m_input_tokens) : Math.max(0, num(u.cache_creation_input_tokens) - w1h);
            const fast = u.speed === 'fast';
            const tok = {
              input: num(u.input_tokens),
              output: num(u.output_tokens),
              cacheRead: num(u.cache_read_input_tokens),
              cacheWrite5m: w5m,
              cacheWrite1h: w1h,
              webSearches: num(u.server_tool_use?.web_search_requests),
              fast,
              usOnly: u.inference_geo === 'us',
            };
            const cost = messageCost(model, tok) ?? 0;
            const mu = (s.usage[model] ||= { messages: 0, input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0, webSearches: 0, fast: 0, costUSD: 0 });
            mu.messages++;
            for (const k of ['input', 'output', 'cacheRead', 'cacheWrite5m', 'cacheWrite1h', 'webSearches']) mu[k] += tok[k];
            if (fast) mu.fast++;
            mu.costUSD += cost;
            inc(s.costByDay, hk.slice(0, 10), cost);
            if (r.effort) inc(s.effort, String(r.effort));
          }
          for (const b of Array.isArray(m.content) ? m.content : []) {
            if (b?.type === 'tool_use') {
              if (b.id && seenTool.has(b.id)) continue;
              if (b.id) seenTool.add(b.id);
              const name = String(b.name || 'unknown');
              inc(s.tools, name);
              inc(s.toolHours, hk);
              const input = b.input || {};
              const touchedPath = input.file_path || input.notebook_path;
              if (typeof touchedPath === 'string' && path.isAbsolute(touchedPath)) {
                const root = gitRoot(touchedPath);
                if (root) inc(s.touched, root);
              }
              if (name === 'Skill' && input.skill) inc(s.skills, String(input.skill));
              if (EDIT_TOOLS.has(name)) {
                const fp = input.file_path || input.notebook_path || input.path;
                if (typeof fp === 'string') {
                  const base = fp.split(/[\\/]/).pop() || '';
                  const ext = base.includes('.') ? base.split('.').pop().toLowerCase() : '';
                  if (ext) inc(s.exts, ext);
                }
                if (name === 'Write') s.linesAdded += lineCount(input.content);
                else if (name === 'Edit') {
                  s.linesAdded += lineCount(input.new_string);
                  s.linesRemoved += lineCount(input.old_string);
                } else if (name === 'MultiEdit' && Array.isArray(input.edits)) {
                  for (const e of input.edits) {
                    s.linesAdded += lineCount(e?.new_string);
                    s.linesRemoved += lineCount(e?.old_string);
                  }
                }
              }
            } else if (b?.type === 'text' && typeof b.text === 'string') {
              const hits = b.text.match(ABSOLUTELY_RIGHT);
              if (hits) s.absolutelyRight += hits.length;
            }
          }
          continue;
        }

        // type === 'user'
        if (sidechain || r.isMeta || r.toolUseResult) continue;
        if (r.permissionMode) inc(s.permissionModes, r.permissionMode);
        const kind = r.origin?.kind;
        if (kind && kind !== 'human') continue;
        const text = userText(r.message);
        if (text == null) continue;
        if (text.startsWith('[Request interrupted')) {
          s.interruptions++;
          continue;
        }
        const cmd = /<command-name>\s*\/?([^<\s]+)\s*<\/command-name>/.exec(text);
        if (cmd) {
          inc(s.slash, '/' + cmd[1]);
          continue;
        }
        if (/^\s*<(task-notification|local-command|system-reminder|bash-)/.test(text)) continue;
        s.prompts++;
      }
    } catch {
      stats.badFiles++;
    }
    done++;
    onProgress?.(done, files.length);
  }

  // Engaged time: gaps between consecutive main-thread events, idle gaps ignored.
  // Each gap is booked on the hour of the later event.
  const out = {};
  const repoRoots = new Set();
  for (const s of Object.values(sessions)) {
    if (!Object.keys(s.messages).length) continue;
    s.times.sort((a, b) => a - b);
    const engaged = {};
    let engagedMs = 0;
    // Longest unbroken stretch: active time between two idle gaps. A session
    // left open for weeks (a bot, a resumed chat) adds up a lot of engaged time,
    // but a sitting ends at the first break longer than IDLE_GAP_MS.
    let stretch = { ms: 0, start: s.times[0] ?? null };
    let cur = { ms: 0, start: s.times[0] ?? null };
    for (let i = 1; i < s.times.length; i++) {
      const gap = s.times[i] - s.times[i - 1];
      if (gap > 0 && gap <= IDLE_GAP_MS) {
        inc(engaged, hourKey(s.times[i]), gap);
        engagedMs += gap;
        cur.ms += gap;
        if (cur.ms > stretch.ms) stretch = { ...cur };
      } else if (gap > IDLE_GAP_MS) {
        cur = { ms: 0, start: s.times[i] };
      }
    }
    const roots = Object.entries(s.touched).sort((a, b) => b[1] - a[1]);
    const cwdRoot = s.cwd && !isHome(s.cwd) ? gitRoot(s.cwd, true) : null;
    let project = 'Unknown';
    if (s.cwd && !isHome(s.cwd)) project = path.basename((cwdRoot || s.cwd).replace(/[\\/]+$/, ''));
    else if (roots[0]) project = path.basename(roots[0][0]);
    else if (s.cwd) project = '~';
    out[s.id] = {
      source: s.source,
      start: s.times[0] ?? Math.min(...Object.keys(s.messages).map((k) => Date.parse(k + ':00:00Z'))),
      end: s.times[s.times.length - 1] ?? null,
      engagedMs,
      longestStretchMs: stretch.ms,
      longestStretchStart: stretch.start,
      mainEvents: s.times.length,
      turnMs: s.turnMs,
      project,
      prompts: s.prompts,
      interruptions: s.interruptions,
      absolutelyRight: s.absolutelyRight,
      subagents: s.subagents,
      messages: s.messages,
      engaged,
      usage: s.usage,
      costByDay: s.costByDay,
      tools: s.tools,
      // Tool calls per UTC hour bucket, for the busiest day.
      toolsByHour: s.toolHours,
      skills: s.skills,
      slash: s.slash,
      exts: s.exts,
      effort: s.effort,
      permissionModes: s.permissionModes,
      linesAdded: s.linesAdded,
      linesRemoved: s.linesRemoved,
      logged: s.logged,
    };
    if (cwdRoot) repoRoots.add(cwdRoot);
    for (const [root] of roots) repoRoots.add(root);
  }
  // Full paths stay in this process, for the git scan on this machine: they
  // are returned apart from the sessions, which may be exported.
  return { sessions: out, stats, repoRoots };
}

/** stats-cache.json of a config folder, reduced to what we use. */
export function readStatsCache(dir, source) {
  let c;
  try {
    c = JSON.parse(fs.readFileSync(path.join(dir, 'stats-cache.json'), 'utf8'));
  } catch {
    return null;
  }
  return {
    source,
    lastComputedDate: c.lastComputedDate || null,
    firstSessionDate: c.firstSessionDate || null,
    dailyActivity: Array.isArray(c.dailyActivity) ? c.dailyActivity : [],
    dailyModelTokens: Array.isArray(c.dailyModelTokens) ? c.dailyModelTokens : [],
    modelUsage: c.modelUsage || {},
  };
}

/** cleanupPeriodDays from a config folder's settings.json (Claude Code's default is 30). */
export function readCleanupDays(dir) {
  try {
    const s = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8'));
    return typeof s.cleanupPeriodDays === 'number' ? s.cleanupPeriodDays : null;
  } catch {
    return null;
  }
}
