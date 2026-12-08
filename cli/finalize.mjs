// Turns a (possibly merged) partial into the stats the story displays.
// Dates are bucketed in the time zone of the machine running this step.

import { messageCost, modelLabel } from './pricing.mjs';

const NIGHT_HOURS = new Set([22, 23, 0, 1, 2, 3, 4]);
const MONTHS = 12;
const PERMISSION_LABELS = {
  bypassPermissions: 'bypass permissions',
  auto: 'auto mode',
  acceptEdits: 'accept edits',
  plan: 'plan mode',
  default: 'ask before acting',
  dontAsk: "don't ask",
};
const EXT_LABELS = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', ipynb: 'Python', rs: 'Rust', go: 'Go', rb: 'Ruby', java: 'Java',
  kt: 'Kotlin', swift: 'Swift', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++',
  cs: 'C#', php: 'PHP', md: 'Markdown', mdx: 'Markdown', html: 'HTML', css: 'CSS',
  scss: 'CSS', json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', sql: 'SQL',
  sh: 'Shell', bash: 'Shell', ps1: 'PowerShell', vue: 'Vue', svelte: 'Svelte',
  txt: 'Text', scad: 'OpenSCAD', lua: 'Lua', dart: 'Dart', r: 'R', astro: 'Astro',
};

const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromHourKey = (k) => new Date(k + ':00:00Z');
const inc = (m, k, by = 1) => m.set(k, (m.get(k) || 0) + by);
const addAll = (m, obj) => {
  for (const [k, v] of Object.entries(obj || {})) inc(m, k, v);
};
const top = (m, n, key = 'name', val = 'count') =>
  [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => ({ [key]: k, [val]: v }));
const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

function streak(sortedDays) {
  let best = { days: 0, from: null, to: null };
  let run = 0;
  let start = null;
  let prev = null;
  for (const k of sortedDays) {
    if (prev && dayDiff(prev, k) === 1) run++;
    else {
      run = 1;
      start = k;
    }
    if (run > best.days) best = { days: run, from: start, to: k };
    prev = k;
  }
  return best;
}

/** An hour with this much active time cannot hold a break longer than IDLE_GAP_MS. */
const BUSY_HOUR_MS = 50 * 60 * 1000;

/**
 * Longest unbroken stretch of activity in a session: {ms, start}.
 * Exports made before longestStretchMs existed only have engaged time per
 * hour; there a sitting is estimated, conservatively, as a run of consecutive
 * hours with at least 50 active minutes each.
 */
export function longestSitting(s) {
  if (typeof s.longestStretchMs === 'number') return s.longestStretchMs > 0 ? { ms: s.longestStretchMs, start: s.longestStretchStart ?? s.start } : null;
  const hours = Object.entries(s.engaged || {})
    .map(([k, ms]) => [Date.parse(k + ':00:00Z'), ms])
    .sort((a, b) => a[0] - b[0]);
  let best = null;
  let run = null;
  for (const [t, ms] of hours) {
    if (ms < BUSY_HOUR_MS) {
      run = null;
      continue;
    }
    if (run && t - run.last === 36e5) {
      run.ms += ms;
      run.last = t;
    } else run = { ms, start: t, last: t };
    if (!best || run.ms > best.ms) best = { ms: run.ms, start: run.start };
  }
  return best;
}

/**
 * @param {any} partial
 * @param {{year: number|'all', now?: Date}} opts
 */
export function finalize(partial, opts) {
  const year = opts.year;
  const now = opts.now || new Date();
  const inYear = (d) => year === 'all' || d.getFullYear() === year;

  const dayMsgs = new Map();
  const dayTools = new Map();
  const dayMs = new Map();
  const monthMs = new Map();
  const monthCost = new Map();
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const sourceDays = new Map(); // source -> Set of local days with log data
  const sourceRange = new Map(); // source -> {from, to, sessions}
  const projects = new Map();
  const models = new Map();
  const tools = new Map();
  const skills = new Map();
  const slash = new Map();
  const exts = new Map();
  const effort = new Map();
  const permSessions = new Map();
  const costBySource = new Map();
  const totals = { prompts: 0, interruptions: 0, absolutelyRight: 0, subagents: 0, turnMs: 0, linesAdded: 0, linesRemoved: 0, loggedAdded: 0, loggedRemoved: 0, sessions: 0, logMessages: 0, logMs: 0, fast: 0, assistant: 0 };
  const validation = [];
  let longest = null;

  for (const s of Object.values(partial.sessions)) {
    let msgs = 0;
    let allMsgs = 0;
    for (const [k, n] of Object.entries(s.messages)) {
      const d = fromHourKey(k);
      allMsgs += n;
      if (!inYear(d)) continue;
      const day = localDay(d);
      inc(dayMsgs, day, n);
      heat[(d.getDay() + 6) % 7][d.getHours()] += n;
      msgs += n;
      if (!sourceDays.has(s.source)) sourceDays.set(s.source, new Set());
      sourceDays.get(s.source).add(day);
      const r = sourceRange.get(s.source) || { from: day, to: day, sessions: 0 };
      if (day < r.from) r.from = day;
      if (day > r.to) r.to = day;
      sourceRange.set(s.source, r);
    }
    for (const [k, n] of Object.entries(s.toolsByHour || {})) {
      const d = fromHourKey(k);
      if (inYear(d)) inc(dayTools, localDay(d), n);
    }
    // A session can run across New Year: its time, messages, tokens and cost
    // are split by hour or day; counts that cannot be split (tools, prompts,
    // the session itself) go to the year that holds most of its messages.
    if (!msgs) continue;
    const home = year === 'all' || msgs * 2 > allMsgs || (msgs * 2 === allMsgs && inYear(new Date(s.start)));
    let engagedMs = 0;
    for (const [k, ms] of Object.entries(s.engaged)) {
      const d = fromHourKey(k);
      if (!inYear(d)) continue;
      inc(dayMs, localDay(d), ms);
      inc(monthMs, localDay(d).slice(0, 7), ms);
      engagedMs += ms;
    }
    totals.logMessages += msgs;
    totals.logMs += engagedMs;
    if (s.mainEvents > 0) {
      const p = projects.get(s.project) || { name: s.project, ms: 0, sessions: 0, prompts: 0 };
      p.ms += engagedMs;
      projects.set(s.project, p);
    }
    if (s.mainEvents > 0 && home) {
      totals.sessions++;
      sourceRange.get(s.source) && sourceRange.get(s.source).sessions++;
      const p = projects.get(s.project);
      p.sessions++;
      p.prompts += s.prompts;
      const sitting = longestSitting(s);
      if (sitting && inYear(new Date(sitting.start)) && (!longest || sitting.ms > longest.ms)) longest = { ...sitting, project: s.project };
      const modes = Object.entries(s.permissionModes || {}).sort((a, b) => b[1] - a[1]);
      if (modes[0]) inc(permSessions, modes[0][0]);
    }
    // Usage is kept per session and model, not per day: it is shared out by
    // the part of the session's cost (day by day) that falls in the year.
    const sessionCost = Object.values(s.usage).reduce((a, u) => a + u.costUSD, 0);
    let costInYear = 0;
    for (const [day, usd] of Object.entries(s.costByDay)) {
      if (!inYear(new Date(day + 'T12:00:00Z'))) continue;
      inc(monthCost, day.slice(0, 7), usd);
      costInYear += usd;
    }
    const share = year === 'all' ? 1 : sessionCost ? costInYear / sessionCost : msgs / allMsgs;
    for (const [id, u] of Object.entries(s.usage)) {
      const m = models.get(id) || { messages: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costUSD: 0 };
      m.messages += u.messages * share;
      m.input += u.input * share;
      m.output += u.output * share;
      m.cacheRead += u.cacheRead * share;
      m.cacheWrite += (u.cacheWrite5m + u.cacheWrite1h) * share;
      m.costUSD += u.costUSD * share;
      models.set(id, m);
      totals.fast += (u.fast || 0) * share;
      totals.assistant += u.messages * share;
    }
    inc(costBySource, s.source, sessionCost * share);
    if (!home) continue;
    for (const k of ['prompts', 'interruptions', 'absolutelyRight', 'subagents', 'turnMs', 'linesAdded', 'linesRemoved']) totals[k] += s[k] || 0;
    if (s.logged) {
      totals.loggedAdded += s.logged.linesAdded;
      totals.loggedRemoved += s.logged.linesRemoved;
    }
    if (s.logged && s.logged.costUSD > 0 && share === 1) validation.push({ est: sessionCost, logged: s.logged.costUSD });
    addAll(tools, s.tools);
    addAll(skills, s.skills);
    addAll(slash, s.slash);
    addAll(exts, s.exts);
    addAll(effort, s.effort);
  }

  // Stats caches fill the days their own source no longer has logs for.
  // Days known only from a stats cache get the pace of the logged sessions of
  // the year, or of all logged sessions when the year has none. With no
  // logged session at all there is no basis, and hours are left unknown.
  let msPerMessage = totals.logMessages ? totals.logMs / totals.logMessages : 0;
  if (!msPerMessage) {
    let ms = 0;
    let n = 0;
    for (const s of Object.values(partial.sessions)) {
      ms += s.engagedMs;
      n += Object.values(s.messages).reduce((a, b) => a + b, 0);
    }
    msPerMessage = n ? ms / n : 0;
  }
  let cacheMessages = 0;
  let cacheSessions = 0;
  const cacheRanges = [];
  for (const c of partial.caches) {
    const logDays = sourceDays.get(c.source) || new Set();
    let from = null;
    let to = null;
    for (const a of c.dailyActivity) {
      if (!a?.date || !(a.messageCount > 0) || logDays.has(a.date)) continue;
      if (c.lastComputedDate && a.date > c.lastComputedDate) continue;
      if (year !== 'all' && Number(a.date.slice(0, 4)) !== year) continue;
      inc(dayMsgs, a.date, a.messageCount);
      if (a.toolCallCount > 0) inc(dayTools, a.date, a.toolCallCount);
      inc(dayMs, a.date, a.messageCount * msPerMessage);
      inc(monthMs, a.date.slice(0, 7), a.messageCount * msPerMessage);
      cacheMessages += a.messageCount;
      cacheSessions += a.sessionCount || 0;
      if (!from || a.date < from) from = a.date;
      if (!to || a.date > to) to = a.date;
    }
    if (from) cacheRanges.push({ label: c.source, kind: 'cache', from, to });

    // Token usage in the cache is all-time: merge it only when it fits in the
    // year and does not overlap this source's logs.
    const logsFrom = sourceRange.get(c.source)?.from;
    const firstYear = c.firstSessionDate ? new Date(c.firstSessionDate).getFullYear() : null;
    const fits = year === 'all' || (firstYear === year && c.lastComputedDate?.startsWith(String(year)));
    const noOverlap = !logsFrom || (c.lastComputedDate && logsFrom > c.lastComputedDate);
    if (!fits || !noOverlap) continue;
    // Spread the cache's all-time cost over months by daily message counts
    // (dailyModelTokens only starts late in older caches).
    const msgsByMonth = new Map();
    for (const a of c.dailyActivity) if (a?.date && a.messageCount > 0) inc(msgsByMonth, a.date.slice(0, 7), a.messageCount);
    const msgsSum = [...msgsByMonth.values()].reduce((x, y) => x + y, 0);
    for (const [id, u] of Object.entries(c.modelUsage)) {
      const t = {
        input: u.inputTokens || 0,
        output: u.outputTokens || 0,
        cacheRead: u.cacheReadInputTokens || 0,
        // The cache does not split write TTLs: priced as 5-minute writes (a lower bound).
        cacheWrite5m: u.cacheCreationInputTokens || 0,
        cacheWrite1h: 0,
      };
      const usd = messageCost(id, t) ?? 0;
      const m = models.get(id) || { messages: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, costUSD: 0 };
      m.input += t.input;
      m.output += t.output;
      m.cacheRead += t.cacheRead;
      m.cacheWrite += t.cacheWrite5m;
      m.costUSD += usd;
      models.set(id, m);
      inc(costBySource, c.source, usd);
      if (msgsSum) for (const [month, n] of msgsByMonth) inc(monthCost, month, (usd * n) / msgsSum);
      else inc(monthCost, 'unknown', usd);
    }
  }

  const days = [...dayMsgs.keys()].sort();
  const byMonth = new Map();
  for (const [k, v] of dayMsgs) inc(byMonth, k.slice(0, 7), v);
  const bestDayEntry = [...dayMsgs.entries()].sort((a, b) => b[1] - a[1])[0];
  const toolDayEntry = [...dayTools.entries()].sort((a, b) => b[1] - a[1])[0];
  const wdMsgs = Array(7).fill(0);
  for (const [k, v] of dayMsgs) wdMsgs[(new Date(k + 'T12:00:00').getDay() + 6) % 7] += v;

  const byHour = Array(24).fill(0);
  heat.forEach((row) => row.forEach((v, h) => (byHour[h] += v)));
  const heatTotal = byHour.reduce((a, b) => a + b, 0);
  const night = byHour.reduce((a, v, h) => a + (NIGHT_HOURS.has(h) ? v : 0), 0);
  const wdHeat = heat.map((row) => row.reduce((a, b) => a + b, 0));

  // Models, ranked by output tokens (comparable between logs and the cache).
  const modelList = [...models.entries()]
    .map(([id, m]) => ({
      id,
      label: modelLabel(id),
      messages: Math.round(m.messages),
      outputTokens: Math.round(m.output),
      tokens: Math.round(m.input + m.output + m.cacheRead + m.cacheWrite),
      costUSD: round2(m.costUSD),
    }))
    .sort((a, b) => b.outputTokens - a.outputTokens);
  const outTotal = modelList.reduce((a, m) => a + m.outputTokens, 0) || 1;
  for (const m of modelList) m.share = Math.round((m.outputTokens / outTotal) * 100);

  const tok = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  for (const m of models.values()) for (const k of Object.keys(tok)) tok[k] += m[k];
  for (const k of Object.keys(tok)) tok[k] = Math.round(tok[k]);
  const totalUSD = [...models.values()].reduce((a, m) => a + m.costUSD, 0);

  const effortTotal = [...effort.values()].reduce((a, b) => a + b, 0);
  const effortList = top(effort, 6, 'level', 'count').map((e) => ({ ...e, share: Math.round((e.count / (effortTotal || 1)) * 100) }));
  const permTotal = [...permSessions.values()].reduce((a, b) => a + b, 0);
  const permList = top(permSessions, 6, 'mode', 'sessions').map((p) => ({
    ...p,
    label: PERMISSION_LABELS[p.mode] || p.mode,
    share: Math.round((p.sessions / (permTotal || 1)) * 100),
  }));

  const langs = new Map();
  for (const [ext, n] of exts) inc(langs, EXT_LABELS[ext] || '.' + ext, n);
  const langTotal = [...langs.values()].reduce((a, b) => a + b, 0) || 1;
  const languages = top(langs, 8, 'name', 'edits').map((l) => ({ ...l, share: round1((l.edits / langTotal) * 100) }));

  // Validation of the price table against Claude Code's own cost-state records.
  const v = validation.filter((x) => x.logged >= 0.5);
  const vEst = v.reduce((a, x) => a + x.est, 0);
  const vLog = v.reduce((a, x) => a + x.logged, 0);
  const errs = v.map((x) => Math.abs(x.est - x.logged) / x.logged).sort((a, b) => a - b);

  // Coverage: which days we have any data for, and holes in between.
  const logRanges = [...sourceRange.entries()].map(([label, r]) => ({ label, kind: 'logs', from: r.from, to: r.to, sessions: r.sessions }));
  const ranges = [...logRanges, ...cacheRanges];
  const covered = new Set();
  for (const r of ranges) for (let d = r.from; d <= r.to; d = addDays(d, 1)) covered.add(d);
  const first = days[0] || null;
  const last = days[days.length - 1] || null;
  const gaps = [];
  if (first) {
    let gapStart = null;
    const end = year === 'all' || year === now.getFullYear() ? localDay(now) : `${year}-12-31`;
    for (let d = first; d <= end; d = addDays(d, 1)) {
      if (!covered.has(d)) gapStart ||= d;
      else if (gapStart) {
        if (dayDiff(gapStart, d) >= 3) gaps.push({ from: gapStart, to: addDays(d, -1), days: dayDiff(gapStart, d) });
        gapStart = null;
      }
    }
  }
  // History is incomplete when the stats cache had to fill days, or when a
  // source's logs start after its first session (as the cache records it)
  // and after the start of the year. Reading a cache is not, by itself, a sign.
  const firstSession = new Map(partial.caches.filter((c) => c.firstSessionDate).map((c) => [c.source, localDay(new Date(c.firstSessionDate))]));
  const yearStart = year === 'all' ? '' : `${year}-01-01`;
  const pruned = cacheMessages > 0 || logRanges.some((r) => firstSession.has(r.label) && r.from > firstSession.get(r.label) && r.from > yearStart);

  // Commits.
  const commitsByDay = new Map();
  let coAuthored = 0;
  const repoNames = new Set();
  for (const c of Object.values(partial.commits || {})) {
    const d = new Date(c.t);
    if (!inYear(d)) continue;
    inc(commitsByDay, localDay(d));
    if (c.co) coAuthored++;
    repoNames.add(c.repo);
  }
  const commitTotal = [...commitsByDay.values()].reduce((a, b) => a + b, 0);
  const commitMonths = new Map();
  const commitWd = Array(7).fill(0);
  for (const [k, n] of commitsByDay) {
    inc(commitMonths, k.slice(0, 7), n);
    commitWd[(new Date(k + 'T12:00:00').getDay() + 6) % 7] += n;
  }

  const hours = (totals.logMs + cacheMessages * msPerMessage) / 36e5;
  const result = {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    year,
    coverage: {
      from: first,
      to: last,
      sources: ranges,
      gaps,
      prunedHistory: pruned,
      hoursEstimated: cacheMessages > 0,
      cleanupTip: (partial.sources || []).some((s) => !(s.cleanupPeriodDays >= 365)),
    },
    totals: {
      hours: round1(hours),
      hoursKnown: msPerMessage > 0 || cacheMessages === 0,
      hoursMeasured: round1(totals.logMs / 36e5),
      claudeWorkingHours: round1(totals.turnMs / 36e5),
      sessions: totals.sessions + cacheSessions,
      messages: totals.logMessages + cacheMessages,
      prompts: totals.prompts,
      activeDays: days.length,
      longestStreak: streak(days),
      bestDay: bestDayEntry ? { date: bestDayEntry[0], messages: bestDayEntry[1], hours: round1((dayMs.get(bestDayEntry[0]) || 0) / 36e5) } : null,
      bestMonth: top(byMonth, 1, 'month', 'messages')[0] || null,
      busiestToolDay: toolDayEntry ? { date: toolDayEntry[0], toolCalls: toolDayEntry[1] } : null,
      bestWeekday: wdMsgs.some(Boolean) ? wdMsgs.indexOf(Math.max(...wdMsgs)) : null,
      subagents: totals.subagents,
      interruptions: totals.interruptions,
      absolutelyRight: totals.absolutelyRight,
      toolCalls: [...tools.values()].reduce((a, b) => a + b, 0),
    },
    daily: days.map((d) => ({ date: d, messages: dayMsgs.get(d), hours: round1((dayMs.get(d) || 0) / 36e5) })),
    activity: {
      byMonth: [...byMonth.entries()].sort().map(([month, messages]) => ({
        month,
        messages,
        hours: round1((monthMs.get(month) || 0) / 36e5),
        costUSD: round2(monthCost.get(month) || 0),
      })),
      heatmap: heat,
      byHour,
      nightOwlPct: heatTotal ? Math.round((night / heatTotal) * 100) : 0,
      // Null when there is no hourly data (a year known only from the stats cache).
      peakHour: heatTotal ? byHour.indexOf(Math.max(...byHour)) : null,
      peakWeekday: heatTotal ? wdHeat.indexOf(Math.max(...wdHeat)) : null,
    },
    projects: [...projects.values()]
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 10)
      .map((p) => ({ name: p.name, hours: round1(p.ms / 36e5), sessions: p.sessions, prompts: p.prompts })),
    commits: commitTotal
      ? {
          total: commitTotal,
          coAuthoredWithClaude: coAuthored,
          repos: repoNames.size,
          byMonth: [...commitMonths.entries()].sort().map(([month, commits]) => ({ month, commits })),
          bestMonth: top(commitMonths, 1, 'month', 'commits')[0],
          bestWeekday: commitWd.indexOf(Math.max(...commitWd)),
          daily: Object.fromEntries([...commitsByDay.entries()].sort()),
        }
      : null,
    github: partial.github && (year === 'all' || partial.github.year === year) ? { total: partial.github.total, days: partial.github.days } : null,
    languages,
    tools: top(tools, 15),
    skills: top(skills, 10),
    slashCommands: top(slash, 10),
    models: modelList,
    favourite: {
      model: modelList[0] ? { id: modelList[0].id, label: modelList[0].label, share: modelList[0].share } : null,
      effort: effortList,
      permissionModes: permList,
      fastSharePct: totals.assistant ? round1((totals.fast / totals.assistant) * 100) : 0,
    },
    tokens: { ...tok, total: tok.input + tok.output + tok.cacheRead + tok.cacheWrite },
    cost: {
      totalUSD: round2(totalUSD),
      lowerBound: pruned || gaps.length > 0,
      bySource: [...costBySource.entries()].map(([label, usd]) => ({ label, usd: round2(usd) })).sort((a, b) => b.usd - a.usd),
      byMonth: [...monthCost.entries()].sort().map(([month, usd]) => ({ month, usd: round2(usd) })),
      validation: {
        sessions: v.length,
        estimatedUSD: round2(vEst),
        loggedUSD: round2(vLog),
        errorPct: vLog ? round1(((vEst - vLog) / vLog) * 100) : null,
        medianAbsErrorPct: errs.length ? round1(errs[Math.floor(errs.length / 2)] * 100) : null,
      },
    },
    lines: { added: totals.linesAdded, removed: totals.linesRemoved, loggedAdded: totals.loggedAdded, loggedRemoved: totals.loggedRemoved },
    longestSession: longest ? { hours: round1(longest.ms / 36e5), date: localDay(new Date(longest.start)), project: longest.project } : null,
  };
  result.archetype = archetype(result);
  return result;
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
    [s.totals.subagents >= 300 && s.totals.subagents / Math.max(1, s.totals.sessions) >= 0.5, 'conductor', 'The Conductor', 'You rarely work alone: you hand out parts and keep the tempo.'],
    [s.totals.longestStreak.days >= 21, 'marathoner', 'The Marathoner', 'Day after day, the same steady pace. Streaks are your love language.'],
    [web / calls >= 0.08, 'scholar', 'The Scholar', 'Before you build, you read. Half your sessions start with a question.'],
    [writes / calls >= 0.25, 'builder', 'The Builder', 'Less talk, more files. You measure a good day in diffs.'],
    [reads / calls >= 0.3, 'detective', 'The Detective', 'You read the codebase like a case file before touching a thing.'],
  ];
  const hit = rules.find((r) => r[0]);
  if (hit) return { id: hit[1], name: hit[2], blurb: hit[3] };
  return { id: 'tinkerer', name: 'The Tinkerer', blurb: 'A bit of everything, all year long. Curiosity is the whole method.' };
}
