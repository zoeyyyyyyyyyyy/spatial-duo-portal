# Spatial Duo design system

The Portal follows the project deck: white, ink and one blue, set in DM Sans. Every other color says something about the data.

- **Tokens:** [`tokens.css`](tokens.css). This is the only place colors, type sizes, spacing, radii, shadows and easing are defined.
- **Live reference:** [`design-system.html`](https://zoeyyyyyyyyyyy.github.io/spatial-duo-portal/design-system.html). Every example on that page uses the production CSS and JS.
- **Portal styles:** [`site.css`](site.css)
- **3D viewer styles:** [`viewer.css`](viewer.css)
- **Chart helpers:** [`viz.js`](viz.js)
- **Viewer chrome:** [`viewer-kit.js`](viewer-kit.js)
- **Location replay:** [`replay.js`](replay.js)

## Principles

1. **One accent.** Blue (`--blue`) marks our method, links and the active state. Nothing else is blue.
2. **Color is data.** Green means best, improved or done. Red means worse or failed. Amber means partial, in progress or unverified. Never use these colors for decoration.
3. **Every number has a direction.** Put "lower is better" or "higher is better" next to every metric, and mark the single best value.
4. **Show what is unverified.** A missing measurement gets a dashed "Not measured" or "Unverified" chip. Never leave it blank and never show it as 0.

## Page order

The homepage answers "how far does it get on a first visit today?" first and keeps the detail further down.

1. **Walk** (`#watch`): the Nov 29 replay, with the four-stage `.today` strip above it.
2. **Findings** (`#progress`): three `.finding` rows, one per research question. Each has one answer, one figure and one next step.
3. **How it works** (`#how`): the story, the system map, then privacy and storage folded under the map steps they belong to.
4. **Evidence** (`#evidence`): the best result at each step, and the recordings.
5. **Timeline** (`#timeline`): every experiment, newest first.
6. **References.**

Two rules keep it readable:

- **An experiment lives in one place: its `.exp` row in the timeline.** Add new work there, under the date it was recorded, with `data-q` set to its question. Don't add a new section for it.
- **A conclusion links to its experiment** instead of repeating it. Change a finding or an evidence row only when the new result changes the answer.

Any link to an experiment's id opens its row. Figures that come from data go into `data-study` (`portal.js`) or `data-bench` (`benchmark.js`) slots.

## Color tokens

### Neutrals

| Token | Value | Use |
|---|---|---|
| `--ink` | #0b0b0c | Text, primary buttons, slider fill |
| `--muted` | #6b6b70 | Secondary text, captions |
| `--faint` | #9a9aa0 | Tertiary text, axis labels |
| `--idle` | #c9cbd1 | Inactive status dots |
| `--bar` | #b6bac3 | Neutral data bars |
| `--track` | #dcdde1 | Bar and slider tracks |
| `--line` | #e7e7ea | Borders, dividers |
| `--surface` | #f5f6f8 | Panels, segmented controls, table heads |
| `--surface-2` | #fafafa | Map and image backdrops |
| `--paper` | #fff | Page, cards |

### Brand

| Token | Value | Use |
|---|---|---|
| `--blue` | #0066dd | Our method, links, active state, our location estimate |
| `--blue-soft` | #e8f0fc | Hover on linked cards, "Next test" card |

The site icon (`favicon.svg`, with `favicon.ico` and `apple-touch-icon.png` exported from it) is a walked route: a blue path (`#3d8bff`) curving up to a white destination dot, on a near-black tile (`#0b0b0c`). It stands for the last mile, the walk that ends at the right door. Keep it as the tab icon only; it is not a logo for figures or slides.

### Semantic

These are only for what the data says.

| Token | Value | Use |
|---|---|---|
| `--green` / `--green-soft` | #14945a / #e6f5ed | Best value, improved, done, verified |
| `--amber` / `--amber-soft` / `--amber-ink` | #d98a04 / #fdf3e0 / #a86800 | In progress, partial, unverified |
| `--red` / `--red-soft` | #d64545 / #fcebeb | Worse, failed, wrong |
| `--gray-est` | #8a8f99 | Earlier estimate (dashed line) |

### Devices

Use the same pair everywhere: point clouds, walking paths, sensor traces, table headers and the rig diagram.

| Token | Value | Use |
|---|---|---|
| `--zoe` | #f2762e | Zoe's phone |
| `--lisa` | #e0438f | Lisa's phone |

### 3D stage

| Token | Use |
|---|---|
| `--stage-1`, `--stage-2`, `--stage-3` | Radial gradient behind point clouds. This is the only dark surface. |
| `--stage-text`, `--stage-muted`, `--stage-icon`, `--stage-grid` | Text, captions, tool icons and the 1 m floor grid on the stage |

## Type

DM Sans, weights 400, 500 and 600. Headings use 500 with tight tracking (`--tracking-tight`). Numbers use `font-variant-numeric: tabular-nums`.

| Token | Size | Use |
|---|---|---|
| `--fs-display` | 56–112 px | Hero title |
| `--fs-h2` | 36–72 px | Section titles |
| `--fs-h3` | 22–30 px | Card and study titles |
| `--fs-stat` | 32–52 px | Big numbers |
| `--fs-body` | 17 px | Body copy |
| `--fs-ui` | 15 px | Controls, table cells |
| `--fs-small` | 14 px | Secondary copy |
| `--fs-caption` | 13 px | Captions, sources, chart notes (muted) |
| `--fs-label` | 12 px | Uppercase labels (`h4`, `.kicker`, table heads) |

## Space, radius, shadow, motion

- **Spacing:** `--space-1`…`--space-8` (4, 8, 12, 16, 24, 32, 48, 64 px). Sections use `--section` and page gutters use `--pad`.
- **Radius:**
  - `--r-pill` for anything you click or filter.
  - `--r-xs` 10, `--r-sm` 12, `--r-md` 14, `--r-lg` 16, `--r-xl` 18 for containers, from small to large.
- **Shadow:** only three.
  - `--shadow-pill`: the selected pill.
  - `--shadow-pop`: popovers.
  - `--shadow-thumb`: slider thumbs.
- **Motion:**
  - Easing is `--ease`, with three durations: `--t-fast` 0.2 s for hovers, `--t-med` 0.45 s for panels, `--t-slow` 0.8 s for scroll reveals.
  - All motion stops under `prefers-reduced-motion`.

## Components

### Controls

| Class | Use |
|---|---|
| `.cta` | Primary link button (ink, blue on hover) |
| `.cta.ghost-cta` | Secondary link button |
| `.ghost` | Small utility button ("Expand all") |
| `.vk-btn`, `.vk-btn.dark` | Toolbar buttons in viewers |
| `.seg`, `.vk-seg` | Segmented control: pick one of a few options |
| `.vk-chip` | Toggle something on the canvas (checkbox inside) |
| `.rp-layer` | Toggle a replay line, with its line swatch `.sw.old` / `.sw.new` / `.sw.ref` |
| `.atlas-tools`, `.walk-nav` | Scene and recording pickers with previous/next |

### Status

| Class | Use |
|---|---|
| `chip(text, tone)` | `ok` / `warn` / `bad` / neutral. States the key result in a study header. |
| `.today` | The four stages of a first visit. `ok`, `warn` or `open` sets the top edge. A link with `data-play` / `data-to` (seconds) plays that part of the walk. |
| `.log`, `.log-day`, `.exp` | The timeline. Days are `done` (green), `now` (amber) or `next` (outline). `.plan` holds the open and upcoming work. |
| `.rqfoot` | Two cards: "What we can conclude" (surface) and "Next test" (`.next`, blue) |
| `.verdict.ok` / `.warn` / `.bad` | Qualitative outcomes, colored on the left edge |

### Data

Every function in `viz.js` returns an HTML string.

| Helper | Use |
|---|---|
| `compare(cols, rows, opts)` | Table with inline bars per numeric column. The best cell gets a green tint and a "Best" tag. `null` becomes a dashed chip. Columns declare `better: 'low' \| 'high'`. |
| `delta(a, b, opts)` | Old → new, with a badge: green (improved), red (worse) or gray (no change) |
| `bars(rows, opts)` | One metric across methods. Neutral gray bars; the best is green. |
| `stats(items)` | Before/after headline numbers with the % change |
| `timeline({from, to, spans, points})` | A ground-truth span (green) against system events (blue) |
| `.benchrow.best` / `.worst` / `.na` / `.cost` | Ranked rows in the live benchmark panels (`benchmark.js`) |

### Explanations

Use these to explain how a method works, not to report raw numbers.

| Class | Use |
|---|---|
| `.bigstats` | Three headline numbers with a one-line meaning. `.bad` / `.warn` tint the number. |
| `.fig3`, `.fig2`, `.figrow` | Equal-width figure rows. Put the claim in bold at the start of each `figcaption`. |
| `.howto` | Numbered method cards. `.was` names what the step replaced. |
| `.notebook` | Experiment log. Each `details` gets a `.sum-t` title with a `small` subtitle and a verdict `chip`. |
| `.reflist` | Reference links with a one-line note on why each matters. |
| `.alg-block` | A titled block inside a long section: `.kicker`, then `h3`, then content. |
| `#sysmap` (`system-map.js`) | The system map, drawn as an architectural sheet: one semi-indoor building pulled apart in an exploded axonometric (plate C ground floor, plate B level 4, plate A our map on top), with the blue loop of six steps wrapped around it, detail bubbles, keynotes, callouts for who takes part, a legend, schedules and a title block. Walls are cut at 1.6 m in black; blue is only our loop and our map layer. One portrait sheet (1040 × 1470, A-series ratio) serves the page, the plotter print and the deck, so change the data in `system-map.js`, not a copy. `window.SystemMap.svg()` returns the drawing on its own. |

### 3D viewer

`stage(host, { camera, control, box | getBox, home })` from `viewer-kit.js` adds:

- **Smooth orbit:** damping, zoom toward the cursor, arrow-key pan.
- **Tool column:** reset, top-down view, zoom in/out, pan mode, full screen, help.
- **Gesture hint:** shown once per session, on the first canvas only.

`addGround(scene, box)` adds the 1 m floor grid. The canvas sits in `.vk-stage`, with `.vk-title` top-left and `.vk-legend` bottom-left (phone dots, point counts, grid).

### Location replay

`mountReplay(root, { out, dataset, base })` from `replay.js`. `only`, `title` and `names` trim it for the Walk section (`watch.js`), and it returns `play(from, to, seconds)`:

- **Map:** greyed out and fitted to the walk.
- **Lines:** earlier estimate (gray, dashed), revised (blue) and offline reference (green, dotted).
- **Transport bar:** play/pause, a scrubber, and clickable event ticks (door candidate, door confirmed, cue issued, cue withdrawn).
- **Cards below the map:** current status for outdoor walks, and before/after metric bars for indoor walks.

## Do

- Mark one best value per metric and say which direction is better.
- Write units next to numbers (s, m, cm, %).
- Use `var(--token)` in CSS. In JS, read tokens with `getComputedStyle(document.documentElement).getPropertyValue('--blue')`. In SVG, use `style="stroke:var(--zoe)"` (presentation attributes cannot read variables).
- Keep imagery varied: charts, photos, scans. Avoid repeating street-and-building illustrations.
- Translate status strings from data files (some are in Chinese) into short English labels.

## Don't

- Don't color something green, red or amber for looks.
- Don't add a second brand color, or a gradient outside the 3D stage.
- Don't hide or zero-fill missing data.
- Don't let a sidebar or table scroll sideways on desktop.
- Don't hard-code hex values in CSS. Add a token instead.

## Adding a token

1. Add it to `tokens.css` with a one-line comment saying what it is for.
2. Add a swatch to `design-system.html` (`data-swatches="name:Use"`).
3. Add a row to the matching table in this file.
