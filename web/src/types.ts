// Shape of the aggregates produced by cli/claude-code.mjs (schemaVersion 1).
// Only counts, durations and names: never message content.

export interface Ranked {
  name: string;
  count: number;
}

export interface Stats {
  schemaVersion: 1;
  generatedAt: string;
  year: number | 'all';
  demo?: boolean;
  sources: {
    claudeCode: {
      files: number;
      subagentFiles: number;
      lines: number;
      badLines: number;
      logsFrom: string | null;
      logsTo: string | null;
    };
    statsCache: { found: boolean; lastComputedDate: string | null; daysAdded: number; tokensMerged: boolean };
  };
  totals: {
    hours: number;
    hoursFromLogs: number;
    claudeWorkingHours: number;
    sessions: number;
    messages: number;
    prompts: number;
    assistantMessages: number;
    activeDays: number;
    longestStreak: { days: number; from: string | null; to: string | null };
    topMonth: { month: string; messages: number } | null;
    subagents: number;
    interruptions: number;
    absolutelyRight: number;
    toolCalls: number;
  };
  activity: {
    byMonth: { month: string; messages: number }[];
    /** 7 rows (Monday first) x 24 hours, local time. */
    heatmap: number[][];
    byHour: number[];
    nightOwlPct: number;
    peakHour: number;
    /** 0 = Monday. */
    peakWeekday: number;
  };
  projects: { name: string; hours: number; sessions: number; prompts: number }[];
  tools: Ranked[];
  skills: Ranked[];
  slashCommands: Ranked[];
  languages: { name: string; edits: number }[];
  models: { id: string; label: string; messages: number; outputTokens: number; tokens: number; costUSD: number }[];
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number; total: number };
  cost: { estimatedUSD: number; loggedUSD: number; sessionsWithLoggedCost: number };
  lines: { added: number; removed: number; loggedAdded: number; loggedRemoved: number };
  longestSession: { hours: number; date: string; project: string } | null;
  archetype: { id: string; name: string; blurb: string };
}
