// Generates web/src/demo/demo-stats.json: an invented, deterministic dataset
// used for the public preview and screenshots. No real data involved.
// Usage: node scripts/make-demo.mjs
import fs from 'node:fs';
import { archetype } from '../cli/finalize.mjs';

let seed = 20261;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pad = (n) => String(n).padStart(2, '0');
const YEAR = 2026;

// A year with a slow start, a spring sprint, a summer dip and a busy autumn.
const monthWeight = [0.35, 0.5, 0.95, 0.8, 0.6, 0.45, 0.25, 0.5, 0.85, 0.9, 1, 0.7];
const daily = [];
const commitsDaily = {};
const github = {};
for (let m = 0; m < 12; m++) {
  const days = new Date(YEAR, m + 1, 0).getDate();
  for (let d = 1; d <= days; d++) {
    const date = `${YEAR}-${pad(m + 1)}-${pad(d)}`;
    if (date > `${YEAR}-12-01`) continue;
    const wd = new Date(date + 'T12:00:00').getDay();
    const p = monthWeight[m] * (wd === 0 || wd === 6 ? 0.45 : 0.85);
    if (rand() < p) {
      const messages = Math.round(150 + rand() * 900 * monthWeight[m] * (rand() < 0.05 ? 3 : 1));
      daily.push({ date, messages, hours: Math.round(messages / 260 * 10) / 10 });
      if (rand() < 0.8) commitsDaily[date] = 1 + Math.floor(rand() * 9);
    }
    if (rand() < p * 0.9) github[date] = 1 + Math.floor(rand() * 12);
  }
}
// One marathon day.
const best = daily.find((d) => d.date === `${YEAR}-03-14`) || daily[40];
best.messages = 4210;
best.hours = 11.4;

const sum = (a) => a.reduce((x, y) => x + y, 0);
const byMonth = [];
for (let m = 1; m <= 12; m++) {
  const key = `${YEAR}-${pad(m)}`;
  const ds = daily.filter((d) => d.date.startsWith(key));
  if (!ds.length) continue;
  const messages = sum(ds.map((d) => d.messages));
  byMonth.push({ month: key, messages, hours: Math.round(sum(ds.map((d) => d.hours)) * 10) / 10, costUSD: Math.round(messages * 0.0137 * 100) / 100 });
}
const commitMonths = new Map();
for (const [d, n] of Object.entries(commitsDaily)) commitMonths.set(d.slice(0, 7), (commitMonths.get(d.slice(0, 7)) || 0) + n);

const heatmap = [
  [2, 0, 0, 0, 0, 0, 1, 6, 22, 48, 61, 58, 30, 41, 66, 72, 69, 51, 33, 24, 28, 31, 19, 8],
  [3, 1, 0, 0, 0, 0, 2, 9, 25, 52, 64, 60, 28, 45, 70, 79, 71, 49, 30, 22, 35, 38, 21, 9],
  [4, 1, 0, 0, 0, 0, 1, 7, 20, 44, 58, 55, 27, 40, 62, 70, 66, 47, 29, 25, 40, 44, 26, 12],
  [3, 0, 0, 0, 0, 0, 1, 8, 23, 50, 63, 59, 31, 43, 68, 74, 70, 50, 31, 23, 30, 33, 20, 7],
  [2, 0, 0, 0, 0, 0, 1, 5, 18, 39, 52, 49, 26, 34, 50, 55, 48, 36, 22, 18, 21, 24, 15, 6],
  [5, 2, 1, 0, 0, 0, 0, 1, 3, 9, 18, 24, 21, 19, 25, 28, 22, 17, 14, 16, 29, 36, 30, 16],
  [6, 3, 1, 0, 0, 0, 0, 0, 2, 6, 14, 20, 19, 17, 22, 26, 20, 15, 12, 19, 33, 41, 34, 18],
];
const byHour = Array.from({ length: 24 }, (_, h) => sum(heatmap.map((r) => r[h])));
const night = [22, 23, 0, 1, 2, 3, 4].reduce((a, h) => a + byHour[h], 0);
const wd = heatmap.map(sum);

const days = daily.map((d) => d.date);
let run = 0;
let bestRun = { days: 0, from: null, to: null };
let start = null;
for (let i = 0; i < days.length; i++) {
  const prev = days[i - 1];
  const contiguous = prev && (Date.parse(days[i]) - Date.parse(prev)) / 864e5 === 1;
  run = contiguous ? run + 1 : 1;
  if (!contiguous) start = days[i];
  if (run > bestRun.days) bestRun = { days: run, from: start, to: days[i] };
}
const messages = sum(daily.map((d) => d.messages));
const hours = Math.round(sum(daily.map((d) => d.hours)) * 10) / 10;
const commitTotal = sum(Object.values(commitsDaily));

const stats = {
  schemaVersion: 2,
  generatedAt: `${YEAR}-12-01T09:00:00.000Z`,
  year: YEAR,
  demo: true,
  coverage: {
    from: days[0],
    to: days[days.length - 1],
    sources: [
      { label: 'laptop/default', kind: 'cache', from: days[0], to: `${YEAR}-10-31` },
      { label: 'laptop/default', kind: 'logs', from: `${YEAR}-11-01`, to: days[days.length - 1], sessions: 61 },
    ],
    gaps: [],
    prunedHistory: true,
    hoursEstimated: true,
    cleanupTip: true,
  },
  totals: {
    hours,
    hoursMeasured: 38.6,
    claudeWorkingHours: 141.2,
    sessions: 486,
    messages,
    prompts: 4180,
    activeDays: days.length,
    longestStreak: bestRun,
    bestDay: { date: best.date, messages: best.messages, hours: best.hours },
    bestMonth: [...byMonth].sort((a, b) => b.messages - a.messages).map(({ month, messages }) => ({ month, messages }))[0],
    bestWeekday: wd.indexOf(Math.max(...wd)),
    busiestToolDay: { date: best.date, toolCalls: 1840 },
    subagents: 214,
    interruptions: 61,
    absolutelyRight: 37,
    toolCalls: 38950,
  },
  daily,
  activity: {
    byMonth,
    heatmap,
    byHour,
    nightOwlPct: Math.round((night / sum(byHour)) * 100),
    peakHour: byHour.indexOf(Math.max(...byHour)),
    peakWeekday: wd.indexOf(Math.max(...wd)),
  },
  projects: [
    { name: 'lighthouse-app', hours: 74.2, sessions: 96, prompts: 1020 },
    { name: 'garden-api', hours: 51.8, sessions: 71, prompts: 690 },
    { name: 'thesis-notes', hours: 33.5, sessions: 58, prompts: 412 },
    { name: 'recipe-box', hours: 21.9, sessions: 40, prompts: 305 },
    { name: 'dotfiles', hours: 9.4, sessions: 33, prompts: 118 },
    { name: 'tiny-synth', hours: 6.1, sessions: 12, prompts: 77 },
  ],
  commits: {
    total: commitTotal,
    coAuthoredWithClaude: Math.round(commitTotal * 0.38),
    repos: 14,
    byMonth: [...commitMonths.entries()].map(([month, commits]) => ({ month, commits })),
    bestMonth: [...commitMonths.entries()].sort((a, b) => b[1] - a[1]).map(([month, commits]) => ({ month, commits }))[0],
    bestWeekday: 1,
    daily: commitsDaily,
  },
  github: { total: sum(Object.values(github)), days: github },
  languages: [
    { name: 'TypeScript', edits: 3420, share: 52.3 },
    { name: 'Markdown', edits: 1310, share: 20 },
    { name: 'Python', edits: 990, share: 15.1 },
    { name: 'CSS', edits: 540, share: 8.3 },
    { name: 'Rust', edits: 210, share: 3.2 },
    { name: 'Shell', edits: 70, share: 1.1 },
  ],
  tools: [
    { name: 'Bash', count: 12840 },
    { name: 'Read', count: 10310 },
    { name: 'Edit', count: 6120 },
    { name: 'Grep', count: 3210 },
    { name: 'Write', count: 2140 },
    { name: 'WebSearch', count: 1290 },
    { name: 'Glob', count: 1010 },
    { name: 'Agent', count: 214 },
  ],
  skills: [
    { name: 'pdf', count: 14 },
    { name: 'frontend-design', count: 9 },
  ],
  slashCommands: [
    { name: '/clear', count: 120 },
    { name: '/model', count: 41 },
    { name: '/compact', count: 18 },
  ],
  models: [
    { id: 'claude-opus-5-5', label: 'Opus 5.5', messages: 30120, outputTokens: 21400000, tokens: 2610000000, costUSD: 1240.5, share: 71 },
    { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', messages: 9870, outputTokens: 5100000, tokens: 702000000, costUSD: 141.2, share: 17 },
    { id: 'claude-fable-5-2', label: 'Fable 5.2', messages: 2100, outputTokens: 3200000, tokens: 310000000, costUSD: 260.4, share: 11 },
    { id: 'claude-haiku-5-5', label: 'Haiku 5.5', messages: 1240, outputTokens: 380000, tokens: 21000000, costUSD: 0.9, share: 1 },
  ],
  favourite: {
    model: { id: 'claude-opus-5-5', label: 'Opus 5.5', share: 71 },
    effort: [
      { level: 'high', count: 22100, share: 61 },
      { level: 'medium', count: 10400, share: 29 },
      { level: 'max', count: 3600, share: 10 },
    ],
    permissionModes: [
      { mode: 'acceptEdits', label: 'accept edits', sessions: 291, share: 60 },
      { mode: 'default', label: 'ask before acting', sessions: 146, share: 30 },
      { mode: 'plan', label: 'plan mode', sessions: 49, share: 10 },
    ],
    fastSharePct: 3.2,
  },
  tokens: { input: 1940000, output: 30080000, cacheRead: 3460000000, cacheWrite: 168980000, total: 3661000000 },
  cost: {
    totalUSD: Math.round(sum(byMonth.map((m) => m.costUSD)) * 100) / 100,
    lowerBound: true,
    bySource: [{ label: 'laptop/default', usd: Math.round(sum(byMonth.map((m) => m.costUSD)) * 100) / 100 }],
    byMonth: byMonth.map((m) => ({ month: m.month, usd: m.costUSD })),
    validation: { sessions: 44, estimatedUSD: 160.2, loggedUSD: 164.3, errorPct: -2.5, medianAbsErrorPct: 1.8 },
  },
  lines: { added: 118430, removed: 41270, loggedAdded: 12040, loggedRemoved: 4110 },
  longestSession: { hours: 6.8, date: `${YEAR}-03-14`, project: 'lighthouse-app' },
};
stats.archetype = archetype(stats);
fs.writeFileSync(new URL('../web/src/demo/demo-stats.json', import.meta.url), JSON.stringify(stats, null, 2) + '\n');
console.log('demo:', stats.totals.hours, 'h,', stats.totals.activeDays, 'days,', commitTotal, 'commits,', stats.archetype.name);
