# Design direction

Claude Wrapped is an unofficial year in review for Claude users. It borrows the story format and the confidence of Spotify Wrapped, and dresses it in the warm, literary register people associate with Claude. It must read as its own thing: no Spotify logo, no Circular or Spotify Mix type, no copied layouts, and no Anthropic logo. The Claude logo (Simple Icons path, `web/src/components/ClaudeMark.tsx`) only labels what the story is about: the small mark beside "Claude Wrapped", the share card header and the big mark on the intro. Every other spark is the data-driven ember.

## 1. What we took from the research

### Spotify Wrapped 2024 and 2025

- Format: full-screen vertical stories, a segmented progress bar at the top, tap right to advance, tap left to go back, press and hold to pause. One idea per screen, revealed in two or three beats.
- 2024: a custom typeface used as form (letters cloned, repeated and stacked into patterns), fluid grid, vivid flat colour fields, playful pixel and shape animation. ([It's Nice That](https://itsnicethat.com/features/spotify-wrapped-2024-graphic-design-041224), [ADC Awards](https://www.oneclub.org/awards/adcawards/-award/51195/wrapped-design/), [Alex Jimenez](https://alexjimenezdesign.substack.com/p/three-design-elements-that-made-spotify))
- 2025: a "visual mixtape", analog plus digital, layered textures, cutouts, doodles, a handmade DIY feel, partly as a reaction to the AI-flavoured 2024 edition. ([Spotify newsroom](https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/), [Prolific North](https://www.prolificnorth.co.uk/news/spotify-wrapped-2025-how-data-drop-became-viral-marketing-moment/))
- What makes it work across years: one huge number per screen, a sentence that frames the number as a story about you, a dramatic colour change at every screen, a ranked top-5 list that feels like a podium, and a final card designed to be screenshotted.

### Claude and Anthropic brand feel

- Warm clay accent (commonly cited around `#D97757`), cream or ivory paper backgrounds, near-black warm ink, an editorial serif for display paired with a calm sans. Tone is literary, quiet, precise, slightly dry. Third-party breakdowns disagree on exact values, so we treat these as a mood, not a spec. ([Geist case study via Abduzeedo](https://abduzeedo.com/node/88673), [design.md summaries](https://www.webdesignhot.com/design.md/claude-ai/))
- We use the Claude spark logo only as a label (see the direction below), never Anthropic's wordmark or its proprietary fonts (Tiempos, Copernicus, Styrene, Anthropic Sans/Serif).

### Story UI practice

- Press-and-hold pause and tap zones are invisible to many users and do not work with screen readers; auto-advance is a time-pressure problem. ([Axess Lab](https://axesslab.com/?p=1984), [Silktide](https://silktide.com/blog/social-media-accessibility-crisis/), [Yale usability](https://usability.yale.edu/web-accessibility/articles/social-media))
- So: a visible pause button, arrow keys and space bar, real buttons for previous and next in the accessibility tree, `aria-live` text for each screen, slower timings than social stories (8 to 12 s), auto-advance paused when the tab is hidden, and `prefers-reduced-motion` honoured (crossfades only, numbers shown at their final value). ([AMP Web Stories accessibility](https://blog.amp.dev/2020/07/16/accessibility-in-web-stories/))
- Layout: mobile first, a 9:16 frame filling the phone screen; on desktop the same frame is centred on a dark warm surround, with tap zones still inside the frame.

## 2. Direction: "Kiln"

A year of work fired in clay. Big, warm, flat colour fields like glazed tiles; an editorial serif that swells as numbers count up; small handwritten-feeling margin notes; a paper grain that keeps everything from looking rendered. Confident like Wrapped, calm like Claude.

### Palette

| Role | Name | Hex |
| --- | --- | --- |
| Paper (default ground) | Ivory | `#F4EFE6` |
| Deeper paper | Bisque | `#E9DFCC` |
| Ink (text, dark grounds) | Soot | `#1B1814` |
| Primary accent | Clay | `#D97757` |
| Dark accent ground | Kiln | `#6E2A1A` |
| Warm highlight | Ochre | `#E7B04B` |
| Cool counterpoint | Glaze | `#A8C3C4` |
| Quiet green | Moss | `#56603A` |

Each screen owns one ground colour (Soot, Clay, Ivory, Kiln, Ochre, Glaze, Bisque) and uses at most two other colours on it. No gradients, no glow, no purple.

### Type

- Display and numbers: **Fraunces** (SIL OFL, variable: weight, optical size, `SOFT`, `WONK`). Numbers are set huge at high optical size; the `SOFT` axis rises while a number counts up so figures look like they are softening in the kiln. Italics for asides.
- Text and interface: **Geist** (SIL OFL), sentence case, normal tracking.
- Small figures and ledgers: **Geist Mono** with tabular numerals.
- All fonts are bundled with the app (Fontsource), never loaded from a CDN: the page makes no network request.
- Rules: sentence case everywhere, no uppercase tracked labels, list ranks are plain `1`, `2`, `3` (never `01`), no emoji.

### Motion principles

1. One idea per beat: headline first, the number second, the aside last (stagger 250 to 400 ms).
2. Springs, not linear tweens, for anything that moves in space (stiffness ~180, damping ~22). Counters use an ease-out over 1.4 s.
3. Screens change by a colour flood: the next ground grows as a circle from the tap point. Arrow keys flood from the edge.
4. Ambient motion is slow (the spark rotates once every 60 s) and stops when paused.
5. Reduced motion: crossfade only, no flood, no rotation, numbers appear at their final value.

### Visual motifs (original)

1. **The ember**: a generative spark. Slim rays leave one shared centre as points and widen to round tips, with no disc or core in the middle: it must never read as a sun. Ray count and lengths come from the user's data (one ray per active month, length from that month's activity), so every ember is different. Never 8 even rays, never the Claude mark.
2. **Kiln arcs**: oversized quarter and half circles bleeding off the frame edges, like the mouth of a kiln or a pot rim.
3. **The sundial**: the 24-hour clock drawn as petals of uneven length, used for the time-of-day screen.
4. **Strata**: ranked lists drawn as stacked clay slabs whose width is the value, the podium of the top-5 screen.
5. **Marginalia**: short italic serif asides with a hand-drawn arrow, the editor's note in the margin ("about 41 feature films").
6. **Ledger**: thin rules and tabular mono numbers, used on the summary card like a receipt from the year.
7. **Paper grain**: a very light SVG noise over every ground.

### Illustration layer (phase 2)

Anthropic's and Claude's wider marketing imagery leans on loose, hand-drawn editorial illustrations: a hand holding a few connected nodes, a plant branching into growth stages, petals rising from a palm, thought bubbles, a pencil drawing circles, all as dark ink lines with flat clay, ivory or sand fills on calm grounds. The "Keep thinking" campaign itself is film and photography of real people, so the illustrated flavour comes from the site and product imagery rather than the campaign. ([Anthropic news imagery](https://www.anthropic.com/news), [Axios on the campaign](https://www.axios.com/2025/09/18/anthropic-brand-campaign-claude), [Creative Bloq](https://www.creativebloq.com/creative-inspiration/advertising/claudes-new-ad-is-a-refreshing-take-on-ai-branding))

We borrow the register, not the drawings. All illustrations are drawn from scratch in SVG, with ink outlines, flat Kiln fills and a slight wobble from a displacement filter so lines feel hand-made:

8. **Butterfly**: wings whose veins fan out like the ember's rays; the wings beat slowly and stop when the story is paused. Used on the time and "how you work" screens, and sized to whatever free space a tall phone leaves (it disappears when there is no room).
9. **Sprig**: a stem with one leaf per month, leaf size from that month's commits. Sits beside the commit count.
10. **Paper stack and landmark**: the year's tokens printed as paperbacks and stacked next to something of about the same height, at true relative height. The scale runs from a single paperback, a coffee mug, a person, a giraffe and a house, through a lighthouse, towers and mountains, up to airliners' cruising altitude, the edge of space and the International Space Station, and the drawing switches with it (`web/src/lib/paper.ts`, tested in `test/paper.test.mjs`).
11. **Constellation**: the favourite tools as nodes joined by dotted curves, node size from use.
12. **Dial**: a kiln knob drawn in ink, one band per thinking-effort level shaded by use, the needle on the share-weighted average. Used on the "how you drive Claude" screen, on a Moss ground.
13. **Glazed pot**: a thrown pot in ink, glazed in horizontal bands, one per language, band height from its share of edits, the biggest at the foot. Used on the languages screen, on a Glaze ground.

The ember stays the signature motif and now also carries data on the model screen: 18 rays shared out between models by their share of output, each model in its own glaze.

### Copy voice

Second person, short, warm, a little dry. Facts first, then one line of wit. Never content from conversations: only counts, durations, names of tools, models and (optionally) projects.
