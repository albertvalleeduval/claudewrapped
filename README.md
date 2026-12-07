# Claude Wrapped

An unofficial year in review for Claude users. It reads your local Claude Code logs, computes aggregates on your machine and plays them back as a story in your browser, with a card you can save and share.

Not affiliated with or endorsed by Anthropic.

## Privacy

- Everything is computed locally. The story is served on `127.0.0.1` only.
- Only aggregates are kept: counts, durations, token totals, names of tools, models and skills, and project folder names. Message content is never stored, shown or exported.
- Project names are hidden on the share card by default.
- Two optional lookups use your own tools: `git log` on your local repositories (turn off with `--no-git`) and your GitHub contribution calendar through a signed-in `gh` CLI (turn off with `--no-github`).

## Usage

```sh
npx claude-wrapped
```

Useful options:

| Option | What it does |
| --- | --- |
| `--dir <path>` | Add a Claude Code config folder (the one holding `projects/`). Repeatable. `~/.claude` and `$CLAUDE_CONFIG_DIR` are always read. |
| `--year <yyyy\|all>` | Year to summarise. |
| `--export <file>` | Write this machine's aggregates to a file and exit. |
| `--merge <files...>` | Combine exports from other machines with this one. Sessions are de-duplicated. |
| `--no-local` | With `--merge`, use only the given files. |
| `--json <file>` | Also write the final stats as JSON. |

Several machines: run `npx claude-wrapped --export laptop.json` on each, copy the files to one machine, then `npx claude-wrapped --merge laptop.json server.json`.

### Coverage and the 30-day cleanup

Claude Code deletes session logs after 30 days by default (`cleanupPeriodDays`). Older days then survive only as daily totals in its stats cache, so hours on those days are estimated and token and cost totals become lower bounds. The terminal prints what was found before the story opens: the span covered by each config folder, any missing days, and whether totals are lower bounds.

To keep a whole year for next time, add this to `~/.claude/settings.json` (and to every other config folder you use):

```json
{ "cleanupPeriodDays": 400 }
```

400 rather than 365 leaves a margin, so last December is still on disk when you run it in early January.

## Development

```sh
npm install
npm run dev            # story with the invented demo data at http://127.0.0.1:5173
npm run parse          # writes your own stats to .local/stats.json (git-ignored)
                       # then open http://127.0.0.1:5173/?data=local
npm run build          # type-check and build the web app into dist/web
npm test               # unit tests (Node 22.18 or later)
npm run screenshots    # with the dev server running; add -- --local for your data
npm run demo           # regenerate the invented demo dataset
```

`?slide=4` opens a given screen; on the dev server `&tokens=2e6` previews the tokens screen for another token count. Never commit anything from `.local/`.

The first mockup ("Kiln", five screens) is tagged `v0-kiln`. To look at it again:

```sh
git switch --detach v0-kiln   # come back with: git switch main
```

Design notes are in `docs/design-direction.md`, the log format and every stat's source in `docs/data-model.md`.

## License

MIT
