# Data model

Everything is computed locally. The parser keeps counts, durations and names (of tools, models, skills, slash commands, file extensions and, optionally, project folders). It never stores or displays message text. The only text it reads beyond structure is a case-insensitive search for one phrase in assistant replies, which is turned into a count.

## 1. Claude Code sources

| Source | Location |
| --- | --- |
| Session logs | `~/.claude/projects/<encoded-cwd>/<sessionId>.jsonl` |
| Subagent logs | `~/.claude/projects/<encoded-cwd>/<sessionId>/subagents/agent-<id>.jsonl` |
| Stats cache | `~/.claude/stats-cache.json` |

`CLAUDE_CONFIG_DIR` overrides `~/.claude`. One JSON object per line. Records written by recent versions (2.1.x) were sampled; older versions write a subset of the same fields.

### Record types that matter

| `type` | Useful fields |
| --- | --- |
| `user` | `timestamp`, `sessionId`, `cwd`, `gitBranch`, `version`, `isSidechain`, `isMeta`, `toolUseResult` (present on tool results), `origin.kind` (`human`, `task-notification`, `coordinator`, `peer`; absent on older versions), `message.content` (string or blocks) |
| `assistant` | `timestamp`, `sessionId`, `isSidechain`, `message.id`, `message.model`, `message.usage` (`input_tokens`, `output_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens`, `cache_creation.ephemeral_5m_input_tokens`, `cache_creation.ephemeral_1h_input_tokens`, `output_tokens_details.thinking_tokens`), `message.content[]` (`text`, `thinking`, `tool_use` with `id`, `name`, `input`) |
| `system` | `subtype`: `turn_duration` (`durationMs`, `messageCount`), `compact_boundary`, `local_command`, `away_summary`, `informational`, `scheduled_task_fire` |
| `cost-state` | `totalCostUSD`, `totalDuration`, `totalAPIDuration`, `totalToolDuration`, `totalLinesAdded`, `totalLinesRemoved`, `startTime`, `modelUsage{model: {inputTokens, outputTokens, cacheReadInputTokens, cacheCreationInputTokens, costUSD, ...}}` |
| `ai-title`, `custom-title`, `agent-name` | Session titles (content: never displayed) |
| `tools-used` | `tools[]` per session |
| `queue-operation` | `operation` (`enqueue`, `dequeue`, `remove`) |
| Skipped | `api-request*`, `data-flow-*`, `file-history-*`, `attachment`, `mode`, `permission-mode`, `session-owner`, `atis-latch`, `last-prompt`, `frame-link`, `artifact-*`, `derived-from`, `continued-in`, `fork-context-ref` |

### Stats cache

`stats-cache.json` (`version` 5 observed): `dailyActivity[] {date, messageCount, sessionCount, toolCallCount}`, `dailyModelTokens[] {date, tokensByModel}`, `modelUsage{model: {inputTokens, outputTokens, cacheReadInputTokens, cacheCreationInputTokens}}` (all time), `totalSessions`, `totalMessages`, `longestSession {sessionId, duration, messageCount, timestamp}`, `firstSessionDate`, `hourCounts{hour: sessions}`, `lastComputedDate`.

## 2. Quirks the parser handles

1. **Raw logs are pruned.** Claude Code deletes session files older than `cleanupPeriodDays` (30 by default). A full year usually needs the stats cache.
2. **The stats cache can be stale.** `lastComputedDate` may be weeks or months old, leaving a hole between the cache and the oldest log. The parser lets logs win on any day they cover, fills other days from the cache, and reports `sources.statsCache.lastComputedDate` so the story can say so.
3. **One assistant message spans several lines.** Each content block is written as its own record with the same `message.id` and a repeated `usage`. Tokens are counted once per `message.id`; tool calls are deduplicated by `tool_use.id`.
4. **Subagents live in nested files** (`<session>/subagents/agent-*.jsonl`, `isSidechain: true`). They count toward tokens, tools and the subagent tally, not toward human prompts or session time.
5. **Most `user` records are not human.** Tool results (`toolUseResult`, `tool_result` blocks), meta records, task notifications, slash-command wrappers (`<command-name>`) and interruptions (`[Request interrupted by user`) are separated out.
6. **`<synthetic>` model** entries are local placeholders, not API calls: ignored.
7. **`cost-state` is cumulative and partial.** Written several times per session (keep the largest), and only by recent versions, so it covers a minority of sessions. Used as a cross-check for the price table, not as the headline.
8. **Session wall-clock time is misleading.** Sessions stay open for hours or days. Hours are computed from gaps between consecutive events of a session, ignoring gaps over 10 minutes.
9. **Many people start Claude from their home folder**, so `cwd` alone says little. When `cwd` is the home folder, the session is attributed to the git repository its file tools touched most.
10. **Truncated last lines** can appear in a log that is still being written: invalid JSON lines are counted and skipped.
11. **Unit mismatch.** The cache's `messageCount` counts every user and assistant record (tool results included), so the parser counts "messages" the same way in logs.
12. **Times are local.** Heatmaps use the machine's time zone.

## 3. Computable stats and their source

| Stat | Source and rule |
| --- | --- |
| Hours with Claude | Logs: per session, sum of gaps between consecutive main-thread events that are 10 min or shorter. Cache-only days: their messages times the logs' time-per-message ratio (flagged as an estimate via `hoursFromLogs`). |
| Claude working hours | Logs: sum of `system/turn_duration.durationMs`. |
| Sessions | Logs: distinct `sessionId` with main-thread events, plus cache `sessionCount` for cache-only days. |
| Messages | Logs: count of `user` and `assistant` records; cache: `messageCount`. |
| Prompts | Logs: human `user` records (see quirk 5). |
| Active days, longest streak | Union of log days and cache days with activity; consecutive local dates. |
| Top month | Messages per month. |
| Weekday x hour heatmap, peak hour, night-owl % | Logs: `user`/`assistant` timestamps in local time; night is 22:00 to 04:59. |
| Top projects | Logs: session hours grouped by `basename(cwd)`, or by the most touched git root when `cwd` is home. Sensitive: the share card can hide names. |
| Top tools | Logs: `tool_use.name`, deduplicated by `tool_use.id`. MCP tools appear as `mcp__server__tool`. |
| Skills | Logs: `tool_use` named `Skill`, `input.skill`. |
| Slash commands | Logs: `<command-name>/x</command-name>` in user records. |
| Languages | Logs: extension of `input.file_path` on `Edit`, `MultiEdit`, `Write`, `NotebookEdit`, mapped to a language. |
| Lines added and removed | Logs: line counts of `Write.content`, `Edit.new_string` / `old_string` (and `MultiEdit.edits`). Cross-check: `cost-state.totalLinesAdded/Removed`. |
| Models split | Logs: `message.model` per unique message; cache `modelUsage` when it does not overlap the logs. |
| Tokens | Sum of input, output, cache read and cache write tokens. |
| API-equivalent cost | Tokens times the price table in `cli/pricing.mjs` (cache writes at 1.25x or 2x input by TTL, cache reads at the model's rate). Checked against `cost-state.totalCostUSD` on overlapping sessions: within about 1 percent. |
| Longest session | Longest unbroken sitting: consecutive main-thread events no more than 10 min apart, summed, in any session (`longestStretchMs` per session in exports). Not wall-clock time, and not a session's total engaged time, since a session left open for weeks keeps adding up. Exports from before this field are estimated conservatively from runs of hours with at least 50 active minutes. |
| Subagents spawned | Count of subagent log files (or `Agent`/`Task` tool calls). |
| Busiest day in tool calls | Logs: tool calls per UTC hour bucket (`toolsByHour`, deduplicated by `tool_use.id`), summed per local day; the stats cache's `toolCallCount` on days only the cache covers. Exports carry `toolsByHour` per session, so it survives `--export` and `--merge`; sessions from older exports without it simply add nothing. |
| Interruptions | User records starting with `[Request interrupted`. |
| "You're absolutely right" | Case-insensitive matches in assistant `text` blocks; only the count is kept. |
| Archetype | Rules over the aggregates (night-owl share, subagent ratio, streak, share of web, write and read tools). |

## 4. claude.ai data export

From public information (Settings, Privacy, Export data; a link arrives by email; the zip is parsed in the browser, never uploaded). Structure varies over time, so the parser must be tolerant:

- `conversations.json`: array of conversations `{uuid, name, created_at, updated_at, chat_messages[]}`, each message `{uuid, sender: "human" | "assistant", created_at, text, content[] (blocks: text, tool_use, tool_result, thinking), attachments[], files[]}`.
- `projects.json`: `{uuid, name, created_at, docs[]}`.
- `users.json`: account info (ignored).
- Not included in practice: model name per message and token usage. Stats from the export are therefore counts and times only: conversations, messages, active days, streaks, heatmap, longest conversation (by messages), projects count, tools used in chats (from `tool_use` block names), attachments count.
- Conversation titles (`name`) are content and are never shown.

## 5. Phase 2 additions

### Several config folders and machines

- Config folders scanned: `~/.claude`, `$CLAUDE_CONFIG_DIR`, and every `--dir <path>` (repeatable). Tools that run Claude Code for several accounts keep one config folder per account; each folder becomes its own source, labelled `<machine>/<folder name>`, where `<machine>` is `--label` or `machine-` and the first 6 hex digits of the SHA-256 of the hostname, so exports never carry the hostname itself.
- `--export file.json` writes a partial: per-session aggregates (hour buckets in UTC, engaged time, token usage and cost per model, tool, skill and command counts, effort and permission-mode counts, folder basename of the project), the stats caches, the user's commit hashes with author dates and a co-author flag, and the GitHub calendar. No message content and no full paths.
- `--merge a.json b.json` combines partials: sessions by `sessionId` (the copy with more messages wins), commits by hash, caches by source. Everything else (days, streaks, heatmap, maxima) is recomputed after the merge, so a day active on two machines counts once and streaks span machines.
- The Claude desktop app's folders (`%APPDATA%/Claude/local-agent-mode-sessions`, `claude-code-sessions`, `claude-code`, `claude-code-vm`) hold scheduled tasks, plugin manifests and binaries, not session transcripts: nothing to read there.

### Where the new fields come from

| Stat | Source |
| --- | --- |
| Effort level | `assistant.effort` (also `perTurnEffort`; the same value appears in `api-request.params.output_config.effort`). Values seen: `low`, `medium`, `high`, `max`. Counted once per API message. |
| Permission mode | `permission-mode` records (`bypassPermissions`, `auto`, `acceptEdits`, `plan`, `default`) and `user.permissionMode`. Each session counts for its most frequent mode. |
| `mode` records | Always `normal` in the sampled versions: not shown. |
| Fast mode | `assistant.message.usage.speed` (`standard` or `fast`). |
| US-only inference | `assistant.message.usage.inference_geo` (`global` or `us`). |
| Web searches | `assistant.message.usage.server_tool_use.web_search_requests`. |
| Best day, month, weekday | Messages per local day, merged across sources and the stats cache. |
| Commits | `git log --all --no-merges` over repositories touched by sessions (working folder and git roots of edited files) plus common dev folders, filtered by the user's identities (`user.email` and `user.name`, global and per repository, plus other addresses used under the same name). Deduplicated by hash. "With Claude" means a `Co-authored-by` trailer naming Claude or Anthropic. |
| GitHub calendar | `gh api graphql` `viewer.contributionsCollection.contributionCalendar` only with `--github`, when `gh` is signed in (off by default: it is the one lookup that contacts a server). |

### Cost

- Priced per API message (`cli/pricing.mjs`), so request-dependent tiers apply: fast mode prices, the Haiku 5.5 rate above 100k prompt tokens, 1.1x for US-only inference, $10 per 1,000 web searches, 5-minute vs 1-hour cache writes.
- Stats-cache usage has no TTL split, so its cache writes are priced as 5-minute writes, and its all-time cost is spread over months by daily message counts.
- Checked against `cost-state.totalCostUSD` session by session (sessions with at least $0.50 logged). The estimate runs a few percent low: Claude Code also makes background calls (titles, summaries, classifiers, mostly Haiku) that appear in `cost-state.modelUsage` but not as assistant records.
- Shown as "at least" whenever history is pruned or has gaps.

### Coverage

`coverage.sources` lists, per source, the span covered by raw logs and by the stats cache; `coverage.gaps` lists runs of 3 days or more with no source at all; `cleanupTip` is set when a source does not keep logs for a year (`cleanupPeriodDays` below 365 or unset, Claude Code's default is 30 days). The story itself does not show coverage: the CLI prints it in the terminal (`cli/coverage.mjs`), with the tip to set `cleanupPeriodDays` to 400.
