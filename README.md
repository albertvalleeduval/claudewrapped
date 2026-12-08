# Claude Wrapped

Your year with Claude Code, played back as a story. `claude-yearbook` reads the logs Claude Code keeps on your machine, computes everything locally and opens a short, Wrapped-style story in your browser, with a card and carousels you can share.

It covers Claude Code in the terminal, the Code tab of the Claude desktop app and the IDE extensions, which all write their sessions to `~/.claude/projects`. It does not see claude.ai chats or cloud sessions.

```sh
npx claude-yearbook
```

Unofficial project, not affiliated with or endorsed by Anthropic. Claude and the Claude logo are trademarks of Anthropic.

![Six screens of the story, from invented demo data](docs/hero.png)

<sub>Screens drawn from the invented demo dataset. [The whole story as a GIF](docs/story.gif).</sub>

## What it shows

1. **Intro**: your year, counted on this machine.
2. **Time**: hours with Claude, active days, longest streak, best day, and every day of the year as a grid.
3. **Golden hour**: when you work, as a 24-hour dial and a weekday by hour heatmap.
4. **Projects**: your top five projects by time, your commits and when you made them.
5. **Languages**: the programming language Claude wrote most for you, and the rest.
6. **Model**: your model of the year and how the others shared the work.
7. **How you drive Claude**: thinking effort and permission mode.
8. **Tokens**: tokens passed back and forth, printed as a stack of paperbacks next to something as tall, and what they would cost at API prices.
9. **How you work**: your favourite tools, skill and command, subagents, and your longest unbroken sitting.
10. **Your card**: an archetype and a summary card, with a Share sheet.

Screens without data (no effort levels recorded, no files edited) are left out.

## Privacy

- **Everything stays on your machine.** The stats are computed locally and the story is served on `127.0.0.1` only, never on your network. Nothing is uploaded, and there is no analytics.
- **What is read:** Claude Code's session logs (`~/.claude/projects`, `$CLAUDE_CONFIG_DIR` and any `--dir`), its `stats-cache.json` and the `cleanupPeriodDays` setting. With git installed, `git log` and `git config` in your local repositories, to count your own commits.
- **What is kept:** counts, durations, token totals, the names of tools, models, skills, slash commands and file extensions, and project folder names. Message content is never stored, shown or exported. The only text searched is one phrase ("you're absolutely right"), and only its count is kept.
- **What is never read:** your prompts and Claude's answers as content, file contents, commit messages, or anything outside the folders above.
- **Network:** none by default. `--github` adds your GitHub contribution calendar through your own signed-in `gh` CLI; it is the only option that contacts a server, and it is off unless you pass it.
- **Sharing:** project names are hidden in everything you share unless you choose to show them.

## Usage

| Option | What it does |
| --- | --- |
| `--dir <path>` | Add a Claude Code config folder (the one holding `projects/`). Repeatable. `~/.claude` and `$CLAUDE_CONFIG_DIR` are always read. |
| `--year <yyyy\|all>` | Year to summarise (default: this year). |
| `--no-git` | Do not count your git commits. |
| `--github` | Also fetch your GitHub contribution calendar with `gh` (off by default). |
| `--export <file>` | Write this machine's aggregates to a file and exit. |
| `--merge <files...>` | Combine exports from other machines with this one. |
| `--no-local` | With `--merge`, use only the given files. |
| `--json <file>` | Also write the final stats as JSON. |
| `--no-open` | Print the link instead of opening the browser. |
| `--port <n>` | Port for the local server (default 4517, or the next free one). |
| `--version`, `--help` | |

Press Ctrl+C to stop the local server when you are done.

### Several machines

Run `npx claude-yearbook --export laptop.json` on each machine, copy the files to one of them, then run `npx claude-yearbook --merge laptop.json server.json`. Exports hold aggregates only: no message content, no full paths, and no hostname (each machine is labelled `machine-` and a short hash of its hostname, or the name you give with `--label`). Sessions are de-duplicated, and streaks, days and maxima are recomputed after the merge, so a day active on two machines counts once.

### Keep a whole year: `cleanupPeriodDays`

Claude Code deletes session logs after 30 days by default. Older days survive only as daily totals in its stats cache, so their hours are estimated and token and cost totals become lower bounds. The terminal prints what was found before the story opens: the span covered by each config folder, any missing days, and whether totals are lower bounds.

To keep a whole year for next time, add this to `~/.claude/settings.json` (and to every other config folder you use):

```json
{ "cleanupPeriodDays": 400 }
```

400 rather than 365 leaves a margin, so last December is still on disk when you run it in early January.

## How the numbers are computed

- **Hours** are Claude's active time: in each session, the gaps between consecutive events are summed, and any gap over 10 minutes counts as a break, not work. Sessions left open for days do not inflate it. Days known only from the stats cache are estimated from your average pace.
- **Longest sitting** is the longest stretch of a session with no break over 10 minutes.
- **Commits** are all your own commits found with `git log` in the repositories your sessions touched and in common code folders (by your git name and e-mail), whether or not Claude helped. "Signed with Claude" counts those with a `Co-authored-by` Claude trailer.
- **Cost** is what the same tokens would cost on the API, message by message at list prices (cache reads and writes, fast mode and web searches included). Subscriptions are not billed this way: it is an equivalent, not a bill. It reads "at least" when part of the year is missing.
- **Tokens** add input, output, cache reads and cache writes.

Every stat's source and the log format are documented in [`docs/data-model.md`](docs/data-model.md).

## Sharing

The last screen has a Share button. Every file is drawn in your browser from the same screens, and nothing is uploaded:

| Target | What you get |
| --- | --- |
| LinkedIn | A PDF carousel: a cover, one page per screen and the share card, 1080 x 1350 (4:5), for a document post. About 1.5 MB. |
| Instagram | Story images (1080 x 1920 PNGs, zipped) or a feed carousel (the 4:5 pages as PNGs, zipped). |
| X | Opens X's compose window with a short text. Only the text goes to X; attach the card yourself. |
| Anywhere | The share card as 1080 x 1080 or 1080 x 1920 PNG, copied to the clipboard, or handed to the system share sheet where the browser supports it. |

## Roadmap

- The claude.ai data export (conversations from the web and desktop apps), read in the browser.
- An optional, gently roasting voice for the story.
- A short video of the story for Reels and LinkedIn.

## Development

```sh
npm install
npm run dev            # story with the invented demo data at http://127.0.0.1:5173
npm run parse          # writes your own stats to .local/stats.json (git-ignored)
                       # then open http://127.0.0.1:5173/?data=local
npm run build          # type-check and build the web app into dist/web
npm test               # unit tests (Node 22.18 or later; the CLI itself runs on Node 18+)
npm run screenshots    # with the dev server running; add -- --local for your data
npm run exports        # drives the share sheet and saves every export into .local/exports
npm run demo           # regenerate the invented demo dataset
```

`?slide=4` opens a given screen. On the dev server, `&tokens=2e6` previews the tokens screen for another token count, `&projects=long` gives every project a 40-character name, and `&names=shown` starts with names shown on the card. Never commit anything from `.local/`.

The first mockup ("Kiln", five screens) is tagged `v0-kiln`. To look at it again:

```sh
git switch --detach v0-kiln   # come back with: git switch main
```

Design notes are in [`docs/design-direction.md`](docs/design-direction.md).

## License

MIT. The Claude logo is used only to say what this is about; it remains Anthropic's trademark.
