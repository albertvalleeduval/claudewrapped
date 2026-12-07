// Tolerant parser for local Claude Code logs.
// Reads ~/.claude/projects/**/*.jsonl (and ~/.claude/stats-cache.json when present),
// keeps only counts and aggregates, and never stores message content.
// See docs/data-model.md for the source of every field.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { costFor, modelLabel } from './pricing.mjs';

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
]);
const HEAD_TYPE = /^\{\s*"type"\s*:\s*"([^"]+)"/;

/** A gap longer than this between two events of a session is treated as idle time. */
const IDLE_GAP_MS = 10 * 60 * 1000;
const NIGHT_HOURS = new Set([22, 23, 0, 1, 2, 3, 4]);
const ABSOLUTELY_RIGHT = /you(?:'|’)re absolutely right/gi;

const EXT_LABELS = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', ipynb: 'Python', rs: 'Rust', go: 'Go', rb: 'Ruby', java: 'Java',
  kt: 'Kotlin', swift: 'Swift', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++',
  cs: 'C#', php: 'PHP', md: 'Markdown', mdx: 'Markdown', html: 'HTML', css: 'CSS',
  scss: 'CSS', json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', sql: 'SQL',
  sh: 'Shell', bash: 'Shell', ps1: 'PowerShell', vue: 'Vue', svelte: 'Svelte',
  txt: 'Plain text', scad: 'OpenSCAD', lua: 'Lua', dart: 'Dart', r: 'R',
};
const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'Write', 'NotebookEdit', 'str_replace_based_edit_tool']);
const SUBAGENT_TOOLS = new Set(['Agent', 'Task']);

export function defaultClaudeDir() {
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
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

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const inc = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by);
const lineCount = (s) => (typeof s === 'string' && s.length ? s.split('\n').length : 0);
const topN = (map, n, keyName = 'name', valName = 'count') =>
  [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => ({ [keyName]: k, [valName]: v }));

/** Text of a user message, or null when it is a tool result / attachment. */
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

const HOME = os.homedir();
const normPath = (s) => s.replace(/[\\/]+$/, '').toLowerCase();
const isHome = (p) => normPath(p) === normPath(HOME);

/** Nearest folder above `file` that holds a .git entry, or null. Memoised per folder. */
const gitRootCache = new Map();
function gitRoot(file) {
  let dir = path.dirname(file);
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
        found = dir;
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

/**
 * Project of a session: the working folder, unless Claude was started from the
 * home folder, in which case we use the git repository touched most often.
 */
function projectName(cwd, touched) {
  if (cwd && !isHome(cwd)) return path.basename(cwd.replace(/[\\/]+$/, '')) || cwd;
  const best = [...touched.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best) return path.basename(best[0]);
  return cwd ? '~' : 'Unknown';
}

/**
 * @param {{claudeDir?: string, year?: number|'all', onProgress?: (done:number,total:number)=>void}} opts
 */
export async function collectClaudeCode(opts = {}) {
  const claudeDir = opts.claudeDir || defaultClaudeDir();
  const year = opts.year ?? new Date().getFullYear();
  const inYear = (d) => year === 'all' || d.getFullYear() === year;
  const files = listJsonl(path.join(claudeDir, 'projects'));

  const seenMsg = new Set();
  const seenTool = new Set();
  /** @type {Map<string, any>} */
  const sessions = new Map();
  const tools = new Map();
  const skills = new Map();
  const slash = new Map();
  const exts = new Map();
  const models = new Map();
  const dayMsgs = new Map();
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const costState = new Map();
  const tok = { input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 };
  const tally = {
    lines: 0, badLines: 0, prompts: 0, assistantMessages: 0, subagents: 0,
    interruptions: 0, absolutelyRight: 0, toolCalls: 0, turnMs: 0,
    linesAdded: 0, linesRemoved: 0, minTs: Infinity, maxTs: -Infinity,
  };

  const getSession = (id) => {
    let s = sessions.get(id);
    if (!s) {
      s = { id, cwd: null, times: [], prompts: 0, touched: new Map() };
      sessions.set(id, s);
    }
    return s;
  };

  let done = 0;
  for (const file of files) {
    const isSubagentFile = /[\\/]subagents[\\/]/.test(file);
    if (isSubagentFile) tally.subagents++;
    const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
    for await (const line of rl) {
      tally.lines++;
      if (!line) continue;
      const head = HEAD_TYPE.exec(line.slice(0, 64));
      if (head && SKIP_TYPES.has(head[1])) continue;
      let r;
      try {
        r = JSON.parse(line);
      } catch {
        tally.badLines++;
        continue;
      }
      if (!r || typeof r !== 'object') continue;
      const type = r.type;

      if (type === 'cost-state') {
        // Cumulative per session: keep the largest snapshot.
        const prev = costState.get(r.sessionId);
        if (!prev || (r.totalCostUSD || 0) >= (prev.totalCostUSD || 0)) costState.set(r.sessionId, r);
        continue;
      }
      if (type === 'system' && r.subtype === 'turn_duration' && typeof r.durationMs === 'number') {
        const d = new Date(r.timestamp);
        if (!isNaN(d) && inYear(d)) tally.turnMs += r.durationMs;
        continue;
      }
      if (type !== 'user' && type !== 'assistant') continue;

      const d = new Date(r.timestamp);
      if (isNaN(d) || !inYear(d)) continue;
      const t = d.getTime();
      tally.minTs = Math.min(tally.minTs, t);
      tally.maxTs = Math.max(tally.maxTs, t);
      const sidechain = isSubagentFile || r.isSidechain === true;
      // "messages" counts every user/assistant record, like stats-cache.json does.
      inc(dayMsgs, dayKey(d));
      heat[(d.getDay() + 6) % 7][d.getHours()]++;
      const sess = r.sessionId ? getSession(r.sessionId) : null;
      if (sess && !sidechain) {
        sess.times.push(t);
        if (!sess.cwd && r.cwd) sess.cwd = r.cwd;
      }

      if (type === 'assistant') {
        const m = r.message || {};
        const model = m.model;
        const msgId = m.id || r.uuid;
        const firstSight = msgId && !seenMsg.has(msgId);
        if (firstSight) seenMsg.add(msgId);
        if (firstSight && model && model !== '<synthetic>') {
          tally.assistantMessages++;
          const u = m.usage || {};
          const cw = u.cache_creation || {};
          const w1h = cw.ephemeral_1h_input_tokens || 0;
          const w5m = cw.ephemeral_5m_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens || 0) - w1h);
          const t1 = {
            input: u.input_tokens || 0,
            output: u.output_tokens || 0,
            cacheRead: u.cache_read_input_tokens || 0,
            cacheWrite5m: w5m,
            cacheWrite1h: w1h,
          };
          for (const k of Object.keys(tok)) tok[k] += t1[k];
          let mm = models.get(model);
          if (!mm) {
            mm = { messages: 0, input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 };
            models.set(model, mm);
          }
          mm.messages++;
          for (const k of Object.keys(t1)) mm[k] += t1[k];
        }
        for (const b of Array.isArray(m.content) ? m.content : []) {
          if (b?.type === 'tool_use') {
            if (b.id && seenTool.has(b.id)) continue;
            if (b.id) seenTool.add(b.id);
            const name = String(b.name || 'unknown');
            tally.toolCalls++;
            inc(tools, name);
            const input = b.input || {};
            const touchedPath = input.file_path || input.notebook_path;
            if (sess && typeof touchedPath === 'string' && path.isAbsolute(touchedPath)) {
              const root = gitRoot(touchedPath);
              if (root) inc(sess.touched, root);
            }
            if (name === 'Skill' && input.skill) inc(skills, String(input.skill));
            if (EDIT_TOOLS.has(name)) {
              const fp = input.file_path || input.notebook_path || input.path;
              if (typeof fp === 'string') {
                const base = fp.split(/[\\/]/).pop() || '';
                const ext = base.includes('.') ? base.split('.').pop().toLowerCase() : '';
                if (ext) inc(exts, ext);
              }
              if (name === 'Write') tally.linesAdded += lineCount(input.content);
              else if (name === 'Edit') {
                tally.linesAdded += lineCount(input.new_string);
                tally.linesRemoved += lineCount(input.old_string);
              } else if (name === 'MultiEdit' && Array.isArray(input.edits)) {
                for (const e of input.edits) {
                  tally.linesAdded += lineCount(e?.new_string);
                  tally.linesRemoved += lineCount(e?.old_string);
                }
              }
            }
          } else if (b?.type === 'text' && typeof b.text === 'string') {
            const hits = b.text.match(ABSOLUTELY_RIGHT);
            if (hits) tally.absolutelyRight += hits.length;
          }
        }
        continue;
      }

      // type === 'user'
      if (sidechain || r.isMeta || r.toolUseResult) continue;
      const kind = r.origin?.kind;
      if (kind && kind !== 'human') continue;
      const text = userText(r.message);
      if (text == null) continue;
      if (text.startsWith('[Request interrupted')) {
        tally.interruptions++;
        continue;
      }
      const cmd = /<command-name>\s*\/?([^<\s]+)\s*<\/command-name>/.exec(text);
      if (cmd) {
        inc(slash, '/' + cmd[1]);
        continue;
      }
      if (/^\s*<(task-notification|local-command|system-reminder|bash-)/.test(text)) continue;
      tally.prompts++;
      if (sess) sess.prompts++;
    }
    done++;
    opts.onProgress?.(done, files.length);
  }

  // Sessions: engaged time = sum of gaps shorter than IDLE_GAP_MS.
  const projects = new Map();
  let engagedMs = 0;
  let longest = null;
  let sessionCount = 0;
  for (const s of sessions.values()) {
    if (!s.times.length) continue;
    sessionCount++;
    s.times.sort((a, b) => a - b);
    let ms = 0;
    for (let i = 1; i < s.times.length; i++) {
      const gap = s.times[i] - s.times[i - 1];
      if (gap <= IDLE_GAP_MS) ms += gap;
    }
    engagedMs += ms;
    const name = projectName(s.cwd, s.touched);
    const p = projects.get(name) || { name, ms: 0, sessions: 0, prompts: 0 };
    p.ms += ms;
    p.sessions++;
    p.prompts += s.prompts;
    projects.set(name, p);
    if (!longest || ms > longest.ms) longest = { ms, start: s.times[0], project: name };
  }

  // Cost-state snapshots: partial coverage, used as a cross-check.
  let loggedUSD = 0;
  let loggedAdded = 0;
  let loggedRemoved = 0;
  for (const c of costState.values()) {
    const st = new Date(c.startTime || 0);
    if (year !== 'all' && c.startTime && st.getFullYear() !== year) continue;
    loggedUSD += c.totalCostUSD || 0;
    loggedAdded += c.totalLinesAdded || 0;
    loggedRemoved += c.totalLinesRemoved || 0;
  }

  // stats-cache.json keeps a longer daily history than the raw logs (which are pruned).
  // Days covered by the raw logs win; the cache only fills days the logs no longer have.
  const cache = readStatsCache(claudeDir);
  const logDays = new Set(dayMsgs.keys());
  const logMessages = [...dayMsgs.values()].reduce((a, b) => a + b, 0);
  let cacheDaysUsed = 0;
  let cacheMessages = 0;
  let cacheSessions = 0;
  if (Array.isArray(cache?.dailyActivity)) {
    for (const a of cache.dailyActivity) {
      if (!a?.date || logDays.has(a.date)) continue;
      const y = Number(a.date.slice(0, 4));
      if (year !== 'all' && y !== year) continue;
      if ((a.messageCount || 0) > 0) {
        dayMsgs.set(a.date, a.messageCount);
        cacheDaysUsed++;
        cacheMessages += a.messageCount;
        cacheSessions += a.sessionCount || 0;
      }
    }
  }
  // Hours for cache-only days are estimated from the logs' own time-per-message ratio.
  const msPerMessage = logMessages ? engagedMs / logMessages : 0;
  const estimatedCacheMs = cacheMessages * msPerMessage;

  // Token usage in the cache covers everything up to lastComputedDate. It is
  // all-time, so it is only merged when the whole cache falls inside the year
  // and the raw logs start after the cutoff (no double counting).
  const cacheCutoff = cache?.lastComputedDate || null;
  const cacheFirstYear = cache?.firstSessionDate ? new Date(cache.firstSessionDate).getFullYear() : null;
  const cacheUsageUsable =
    !!cache?.modelUsage && !!cacheCutoff && (year === 'all' || (cacheFirstYear === year && Number(cacheCutoff.slice(0, 4)) === year));
  const logsStartAfterCutoff = !!cacheCutoff && isFinite(tally.minTs) && dayKey(new Date(tally.minTs)) > cacheCutoff;
  const tokensMerged = cacheUsageUsable && logsStartAfterCutoff;
  if (tokensMerged) {
    for (const [model, u] of Object.entries(cache.modelUsage)) {
      let mm = models.get(model);
      if (!mm) {
        mm = { messages: 0, input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 };
        models.set(model, mm);
      }
      const t1 = {
        input: u.inputTokens || 0,
        output: u.outputTokens || 0,
        cacheRead: u.cacheReadInputTokens || 0,
        // The cache does not split write TTLs: price them as 5-minute writes (lower bound).
        cacheWrite5m: u.cacheCreationInputTokens || 0,
        cacheWrite1h: 0,
      };
      for (const k of Object.keys(t1)) {
        mm[k] += t1[k];
        tok[k] += t1[k];
      }
    }
  }

  const days = [...dayMsgs.keys()].sort();
  const streak = longestStreak(days);
  const byMonth = new Map();
  for (const [k, v] of dayMsgs) inc(byMonth, k.slice(0, 7), v);
  const topMonth = topN(byMonth, 1, 'month', 'messages')[0] || null;

  const byHour = Array(24).fill(0);
  heat.forEach((row) => row.forEach((v, h) => (byHour[h] += v)));
  const heatTotal = byHour.reduce((a, b) => a + b, 0);
  const night = byHour.reduce((a, v, h) => a + (NIGHT_HOURS.has(h) ? v : 0), 0);
  const peakHour = byHour.indexOf(Math.max(...byHour));
  const wdTotals = heat.map((row) => row.reduce((a, b) => a + b, 0));
  const peakWeekday = wdTotals.indexOf(Math.max(...wdTotals));

  const modelList = [...models.entries()]
    .map(([id, m]) => ({
      id,
      label: modelLabel(id),
      messages: m.messages,
      outputTokens: m.output,
      tokens: m.input + m.output + m.cacheRead + m.cacheWrite5m + m.cacheWrite1h,
      costUSD: round2(costFor(id, m) ?? 0),
    }))
    .sort((a, b) => b.tokens - a.tokens);
  const estimatedUSD = modelList.reduce((a, m) => a + m.costUSD, 0);

  const langs = new Map();
  for (const [ext, n] of exts) inc(langs, EXT_LABELS[ext] || '.' + ext, n);

  const totals = {
    hours: round1((engagedMs + estimatedCacheMs) / 36e5),
    hoursFromLogs: round1(engagedMs / 36e5),
    claudeWorkingHours: round1(tally.turnMs / 36e5),
    sessions: sessionCount + cacheSessions,
    messages: logMessages + cacheMessages,
    prompts: tally.prompts,
    assistantMessages: tally.assistantMessages,
    activeDays: days.length,
    longestStreak: streak,
    topMonth,
    subagents: tally.subagents,
    interruptions: tally.interruptions,
    absolutelyRight: tally.absolutelyRight,
    toolCalls: tally.toolCalls,
  };

  const result = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    year,
    sources: {
      claudeCode: {
        files: files.length,
        subagentFiles: tally.subagents,
        lines: tally.lines,
        badLines: tally.badLines,
        logsFrom: isFinite(tally.minTs) ? new Date(tally.minTs).toISOString() : null,
        logsTo: isFinite(tally.maxTs) ? new Date(tally.maxTs).toISOString() : null,
      },
      statsCache: {
        found: !!cache,
        lastComputedDate: cacheCutoff,
        daysAdded: cacheDaysUsed,
        tokensMerged,
      },
    },
    totals,
    activity: {
      byMonth: [...byMonth.entries()].sort().map(([month, messages]) => ({ month, messages })),
      heatmap: heat,
      byHour,
      nightOwlPct: heatTotal ? Math.round((night / heatTotal) * 100) : 0,
      peakHour,
      peakWeekday,
    },
    projects: [...projects.values()]
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 10)
      .map((p) => ({ name: p.name, hours: round1(p.ms / 36e5), sessions: p.sessions, prompts: p.prompts })),
    tools: topN(tools, 15),
    skills: topN(skills, 10),
    slashCommands: topN(slash, 10),
    languages: topN(langs, 8, 'name', 'edits'),
    models: modelList,
    tokens: {
      input: tok.input,
      output: tok.output,
      cacheRead: tok.cacheRead,
      cacheWrite: tok.cacheWrite5m + tok.cacheWrite1h,
      total: tok.input + tok.output + tok.cacheRead + tok.cacheWrite5m + tok.cacheWrite1h,
    },
    cost: { estimatedUSD: round2(estimatedUSD), loggedUSD: round2(loggedUSD), sessionsWithLoggedCost: costState.size },
    lines: {
      added: tally.linesAdded,
      removed: tally.linesRemoved,
      loggedAdded,
      loggedRemoved,
    },
    longestSession: longest
      ? { hours: round1(longest.ms / 36e5), date: dayKey(new Date(longest.start)), project: longest.project }
      : null,
  };
  result.archetype = archetype(result);
  return result;
}

function readStatsCache(claudeDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(claudeDir, 'stats-cache.json'), 'utf8'));
  } catch {
    return null;
  }
}

function longestStreak(sortedDays) {
  let best = { days: 0, from: null, to: null };
  let run = 0;
  let start = null;
  let prev = null;
  for (const k of sortedDays) {
    const cur = new Date(k + 'T12:00:00');
    if (prev && Math.round((cur - prev) / 864e5) === 1) run++;
    else {
      run = 1;
      start = k;
    }
    if (run > best.days) best = { days: run, from: start, to: k };
    prev = cur;
  }
  return best;
}

/** Rule-based archetype: the first rule that matches wins. */
export function archetype(s) {
  const toolCount = (n) => s.tools.find((t) => t.name === n)?.count || 0;
  const calls = Math.max(1, s.totals.toolCalls);
  const reads = toolCount('Read') + toolCount('Grep') + toolCount('Glob');
  const writes = toolCount('Edit') + toolCount('Write') + toolCount('MultiEdit');
  const web = toolCount('WebSearch') + toolCount('WebFetch');
  const rules = [
    [s.activity.nightOwlPct >= 30, 'night-shift', 'The Night Shift', 'Your best ideas arrive after dark, and Claude keeps the lamp on.'],
    [s.totals.subagents >= 50 && s.totals.subagents / Math.max(1, s.totals.sessions) >= 0.5, 'conductor', 'The Conductor', 'You rarely work alone: you hand out parts and keep the tempo.'],
    [s.totals.longestStreak.days >= 21, 'marathoner', 'The Marathoner', 'Day after day, the same steady pace. Streaks are your love language.'],
    [web / calls >= 0.08, 'scholar', 'The Scholar', 'Before you build, you read. Half your sessions start with a question.'],
    [writes / calls >= 0.25, 'builder', 'The Builder', 'Less talk, more files. You measure a good day in diffs.'],
    [reads / calls >= 0.3, 'detective', 'The Detective', 'You read the codebase like a case file before touching a thing.'],
  ];
  const hit = rules.find((r) => r[0]);
  if (hit) return { id: hit[1], name: hit[2], blurb: hit[3] };
  return { id: 'tinkerer', name: 'The Tinkerer', blurb: 'A bit of everything, all year long. Curiosity is the whole method.' };
}

const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;
