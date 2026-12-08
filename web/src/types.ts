// Shape of the stats produced by cli/finalize.mjs (schemaVersion 2).
// Only counts, durations and names: never message content.

export interface Ranked {
  name: string;
  count: number;
}

export interface Stats {
  schemaVersion: 2;
  generatedAt: string;
  year: number | 'all';
  demo?: boolean;
  coverage: {
    from: string | null;
    to: string | null;
    sources: { label: string; kind: 'logs' | 'cache'; from: string; to: string; sessions?: number }[];
    gaps: { from: string; to: string; days: number }[];
    prunedHistory: boolean;
    hoursEstimated: boolean;
    cleanupTip: boolean;
  };
  totals: {
    hours: number;
    /** False when the year is known only from a stats cache and no logged session gives a pace. */
    hoursKnown?: boolean;
    hoursMeasured: number;
    claudeWorkingHours: number;
    sessions: number;
    messages: number;
    prompts: number;
    activeDays: number;
    longestStreak: { days: number; from: string | null; to: string | null };
    bestDay: { date: string; messages: number; hours: number } | null;
    bestMonth: { month: string; messages: number } | null;
    /** Day with the most tool calls (logs, plus the stats cache on days it alone covers). */
    busiestToolDay?: { date: string; toolCalls: number } | null;
    /** 0 = Monday. */
    bestWeekday: number | null;
    subagents: number;
    interruptions: number;
    absolutelyRight: number;
    toolCalls: number;
  };
  daily: { date: string; messages: number; hours: number }[];
  activity: {
    byMonth: { month: string; messages: number; hours: number; costUSD: number }[];
    /** 7 rows (Monday first) x 24 hours, local time. */
    heatmap: number[][];
    byHour: number[];
    nightOwlPct: number;
    /** Null when there is no hourly data. */
    peakHour: number | null;
    /** 0 = Monday. */
    peakWeekday: number | null;
  };
  projects: { name: string; hours: number; sessions: number; prompts: number }[];
  commits: {
    total: number;
    coAuthoredWithClaude: number;
    repos: number;
    byMonth: { month: string; commits: number }[];
    bestMonth: { month: string; commits: number };
    bestWeekday: number;
    daily: Record<string, number>;
  } | null;
  github: { total: number; days: Record<string, number> } | null;
  languages: { name: string; edits: number; share: number }[];
  tools: Ranked[];
  skills: Ranked[];
  slashCommands: Ranked[];
  models: { id: string; label: string; messages: number; outputTokens: number; tokens: number; costUSD: number; share: number }[];
  favourite: {
    model: { id: string; label: string; share: number } | null;
    effort: { level: string; count: number; share: number }[];
    permissionModes: { mode: string; label: string; sessions: number; share: number }[];
    fastSharePct: number;
  };
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number; total: number };
  cost: {
    totalUSD: number;
    lowerBound: boolean;
    bySource: { label: string; usd: number }[];
    byMonth: { month: string; usd: number }[];
    validation: { sessions: number; estimatedUSD: number; loggedUSD: number; errorPct: number | null; medianAbsErrorPct: number | null };
  };
  lines: { added: number; removed: number; loggedAdded: number; loggedRemoved: number };
  longestSession: { hours: number; date: string; project: string } | null;
  archetype: { id: string; name: string; blurb: string };
}
