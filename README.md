# Aliens Go Home

**A cosmic colour-flow puzzle built with React and Redux.** The mothership is stranded across the galaxy and its crew is scattered on strange worlds. Charge the homing beam, gather every species and bring the whole crew aboard before the fuel runs dry.

Aliens Go Home began in 2019 as a Create React App + Redux learning scaffold named `aliens-go-home`: a `Provider` wired to a reducer whose only state was the placeholder message `"Integrate React and Redux"`. Between 2023 and 2025 that scaffold grew into the complete, tested browser game documented here — a pure deterministic puzzle engine, an optimal-route solver, 12 hand-built campaign missions, endless procedural expeditions, saved progress, accessible React components and a polished cosmic arcade interface.

## Features

- **Pure, deterministic engine** — immutable state transitions, seeded generators, no clocks or ambient randomness, no runtime dependencies in `src/game/`.
- **Optimal hints** — an IDA* solver over a monochromatic component graph proves the shortest winning line; a greedy fallback always finds a playable move.
- **Undo, hints and restart** — snapshot-based undo restores every field; hints preview the next species without spending fuel.
- **12 campaign levels + endless expeditions** — hand-built boards from 5×5 / 3 species up to 10×10 / 6 species, then seeded procedural boards from level 13 onward.
- **Swarm streak, fuel bonus and stars** — chaining multi-alien rescues raises a ×2 to ×5 score multiplier; unused fuel pays 25 points per move; every win earns at least one star.
- **Saved progress** — best score, highest unlocked level, rescued totals and per-level stars persist in `localStorage` under `aliensGoHome.progress.v1` and degrade safely when storage is blocked.
- **Keyboard, pointer and touch** — chunky species buttons, digits 1–6, `U` undo, `H` hint, `R` restart and `Esc` for dismissible dialogs.
- **Accessible dialogs and live narration** — real buttons, a polite live region, modal focus trapping, focus restoration and species that differ by name, colour name and eye count.
- **Responsive cosmic design** — CSS custom properties, a glass-and-nebula mission-control look, fluid board grid and layouts that fit from small phones to wide desktops.
- **Installable web app assets** — web manifest, custom alien SVG favicon and PNG icons.
- **Redux Toolkit state** — three plain slices (`game`, `ui`, `progress`) fed by a single move thunk and an exactly-once persistence subscriber.

## How to play

1. The homing beam starts on the top-left alien's species. Every same-species alien orthogonally connected to that cell is already aboard.
2. Pick a **different** species that can reach your rescued territory. Its whole connected group beams aboard, one fuel is spent and the beam takes on that species' colour.
3. Every move must rescue at least one alien. When the last alien is aboard you win and score 25 bonus points for each unused fuel unit. If fuel hits zero with aliens still stranded, the mission is lost.

Capturing a single alien scores 10 points. Every extra alien in the same move adds 5 points, and rescuing 2 or more in one move builds a swarm streak that multiplies that move's points (×2, ×3, ×4, then ×5). A single-alien rescue resets the streak to ×1.

## Quick start

Use Node.js 20 or newer (CI runs on Node 22) and npm.

```bash
npm install
npm run dev          # dev server at http://localhost:5173
npm test             # Vitest: 24 files, 367 tests
npm run test:watch   # watch mode
npm run build        # production bundle in dist/
npm run preview      # serve the built bundle locally
npm run smoke        # 30-check browser smoke test; run after `npm run build`
./scripts/check.sh   # npm test followed by npm run build (also `npm run check`)
```

`npm run smoke` serves `dist/` and drives a locally installed headless Chrome or Chromium over the DevTools Protocol through 30 PASS/FAIL checks (start dialog, hinted play to a win, saved progress, Next Level, undo, Help/Escape, keyboard shortcuts, level chooser, restart, manifest/icons and mobile overflow). It skips with exit code 0 when no compatible browser is available.

## Levels and scoring at a glance

The campaign has 12 fixed missions. `par` is the proven optimal move count (verified against the solver in the test suite); `fuel` adds a small, steadily tighter slack on top of par.

| Level | Mission | Board | Species | Par | Fuel |
| ---: | --- | --- | ---: | ---: | ---: |
| 1 | First Contact | 5×5 | 3 | 3 | 6 |
| 2 | Moonbeam | 6×6 | 3 | 4 | 7 |
| 3 | Asteroid Alley | 6×6 | 4 | 5 | 8 |
| 4 | Cryo Pods | 7×7 | 4 | 7 | 10 |
| 5 | Nebula Drift | 8×8 | 4 | 8 | 11 |
| 6 | Comet Tail | 8×8 | 5 | 9 | 11 |
| 7 | Star Nursery | 9×9 | 5 | 10 | 12 |
| 8 | Wormhole Run | 9×9 | 5 | 11 | 13 |
| 9 | Galactic Core | 9×9 | 6 | 12 | 14 |
| 10 | Void Garden | 10×10 | 6 | 14 | 16 |
| 11 | Gravity Well | 10×10 | 6 | 15 | 16 |
| 12 | Homebound | 10×10 | 6 | 16 | 17 |

From level 13 the expedition never ends. Procedural boards cycle edge lengths 8, 9, 10 and 11, always use 6 species, grow a planned route from 14 to 26 moves, set fuel to route length + 2 and set `par` to that planned route length. The route is guaranteed to clear the board, though the solver may find something shorter. See [docs/LEVELS_AND_SCORING.md](docs/LEVELS_AND_SCORING.md) for the full formulas and worked examples.

**Fuel bonus:** `movesLeft × 25` added on the winning move. **Stars:** 3 stars when remaining fuel is at least `ceil(totalFuel × 0.35)`, 2 stars at `ceil(totalFuel × 0.15)` (minimum 1), otherwise 1 star.

## Controls

| Input | Action |
| --- | --- |
| Species button / `1`–`6` | Charge the beam to that species (must be a different species that rescues at least one alien) |
| `U` or Undo button | Undo the last move while the mission is still in progress |
| `H` or Hint button | Highlight the recommended species and announce the plan |
| `R` or Restart button | Restart the current mission from full fuel |
| `Esc` | Close the How to play or Levels dialog (never Start, Win or Lose) |
| `Enter` / `Space` | Activate the focused button natively |

Shortcuts are ignored when Ctrl, Meta or Alt is held, when focus is in an editable field and while a dialog is open.

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html` | Vite HTML entry with title, description, theme colour, mobile web-app and social meta, manifest and icons |
| `src/main.jsx` | Calls `startGame(document.getElementById('root'))` |
| `src/app.jsx` | Bootstrap, Redux provider, controller API and persistence subscriber |
| `src/game/` | Pure engine: constants, random, board, scoring, solver, levels, engine, storage |
| `src/store/` | Redux Toolkit slices, selectors and the `attemptColor` thunk |
| `src/components/` | React UI: App, Header, Hud, Board, Alien, SpeciesPalette, Toolbar, StatusLine, Footer, Modal, Overlays, icons |
| `src/components/overlays/` | Start, Help, Levels, Win and Lose dialogs |
| `src/hooks/` | Shortcut listener and capture / invalid / score animation hooks |
| `src/utils/` | Pure helpers for formatting, keyboard resolution, overlay priority, focus and species styles |
| `src/styles/` | Tokens, base, layout, components, board and overlay stylesheets |
| `tests/engine/` | 12 engine test files (252 tests) |
| `tests/ui/` | 12 UI test files (115 tests) plus `helpers.jsx` harness |
| `public/` | `favicon.svg`, `icons/` PNGs and `manifest.json` |
| `scripts/` | `check.sh` (test + build) and `smoke.mjs` (browser smoke test) |
| `.github/workflows/` | CI (`ci.yml`) and GitHub Pages deployment (`deploy.yml`) |
| `docs/` | Architecture, rules, engine, UI, state, design, testing, deployment and more |

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — layers, data flow, state shape and controller API
- [docs/GAME_RULES.md](docs/GAME_RULES.md) — complete rules with worked examples
- [docs/GAME_ENGINE.md](docs/GAME_ENGINE.md) — module-by-module engine reference
- [docs/LEVELS_AND_SCORING.md](docs/LEVELS_AND_SCORING.md) — campaign table, procedural formulas, scoring and stars
- [docs/UI_AND_COMPONENTS.md](docs/UI_AND_COMPONENTS.md) — component tree, DOM hooks, overlays and shortcuts
- [docs/STATE_MANAGEMENT.md](docs/STATE_MANAGEMENT.md) — Redux slices, thunks, selectors and persistence
- [docs/DESIGN.md](docs/DESIGN.md) — visual identity, tokens, layout and motion
- [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) — semantics, keyboard, dialogs and contrast
- [docs/TESTING.md](docs/TESTING.md) — Vitest setup, suites, harness, smoke and CI
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — static build, GitHub Pages and other hosts
- [docs/MIGRATION.md](docs/MIGRATION.md) — the 2019 scaffold and what changed
- [docs/ROADMAP.md](docs/ROADMAP.md) — ideas for future versions
- [docs/CHANGELOG.md](docs/CHANGELOG.md) — release history
- [docs/FAQ.md](docs/FAQ.md) — common questions and troubleshooting
- [CONTRIBUTING.md](CONTRIBUTING.md) — conventions, tests and pull request checks
- [NOTICE](NOTICE) — credits, asset provenance and dependency licences

## Credits, assets and licence status

Aliens Go Home is a 2025 rebuild of an unfinished 2019 Create React App + Redux prototype by **Prasanga Dhakal**. The original repository did not include a licence file, so the terms of redistribution have not been established; see [NOTICE](NOTICE) before reusing the original work. All game visuals are drawn with CSS and inline SVG, the icons and favicon were created for this project, and the app loads no external fonts, images or CDNs. Runtime and development dependencies are MIT-licensed open-source packages listed in [NOTICE](NOTICE).
