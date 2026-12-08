// Combines partials from several machines or accounts. Sessions are
// de-duplicated by sessionId (the richer copy wins), commits by hash, and the
// GitHub calendar by keeping the larger count per day. Everything else is
// recomputed from the merged sessions in finalize.mjs, so streaks, heatmaps
// and maxima stay correct.

import { PARTIAL_KIND, PARTIAL_VERSION } from './collect.mjs';

const weight = (s) => Object.values(s.messages || {}).reduce((a, b) => a + b, 0);

export function emptyPartial() {
  return { kind: PARTIAL_KIND, version: PARTIAL_VERSION, createdAt: new Date().toISOString(), sources: [], sessions: {}, caches: [], commits: {}, gitRepos: 0, github: null };
}

export function assertPartial(p, name = 'file') {
  if (!p || p.kind !== PARTIAL_KIND) throw new Error(`${name} is not a claude-wrapped export`);
  if (p.version !== PARTIAL_VERSION) throw new Error(`${name} was exported by another version (v${p.version}, expected v${PARTIAL_VERSION})`);
  return p;
}

export function mergePartials(parts) {
  const out = emptyPartial();
  const sourceLabels = new Set();
  // One stats cache per source: a later copy of the same cache holds everything the earlier one did.
  const caches = new Map();
  for (const p of parts) {
    for (const s of p.sources) {
      if (sourceLabels.has(s.label)) continue;
      sourceLabels.add(s.label);
      out.sources.push(s);
    }
    for (const [id, s] of Object.entries(p.sessions)) {
      const prev = out.sessions[id];
      if (!prev || weight(s) > weight(prev)) out.sessions[id] = s;
    }
    for (const c of p.caches) {
      const prev = caches.get(c.source);
      if (!prev || (c.lastComputedDate || '') > (prev.lastComputedDate || '')) caches.set(c.source, c);
    }
    Object.assign(out.commits, p.commits);
    out.gitRepos += p.gitRepos || 0;
    if (p.github) {
      if (!out.github || out.github.year !== p.github.year) out.github = { ...p.github, days: { ...p.github.days } };
      else {
        for (const [d, n] of Object.entries(p.github.days)) out.github.days[d] = Math.max(out.github.days[d] || 0, n);
        out.github.total = Math.max(out.github.total, p.github.total);
      }
    }
  }
  out.caches = [...caches.values()];
  return out;
}
