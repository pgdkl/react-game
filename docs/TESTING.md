# Testing

The project uses **Vitest 2** with **jsdom 25**, **@testing-library/react 16**, **@testing-library/user-event 14** and **@testing-library/jest-dom 6**. The suite is deterministic and fast: 24 test files, 367 tests, about five seconds on a typical laptop.

## Configuration

`vite.config.js` configures both Vite and Vitest in one file:

- `base: './'` and `plugins: [react()]` for the app build.
- `test.environment: 'jsdom'`, `test.globals: true` (so `describe`, `it`, `expect` and `afterEach` are available without imports).
- `test.setupFiles: './tests/setup.js'`.
- `test.include: ['tests/**/*.test.{js,jsx}']` — shared helpers such as `tests/ui/helpers.jsx` are excluded.
- `test.css: false` — stylesheets are not processed in jsdom; `src/app.jsx` still imports `src/styles/index.css` so the production build includes it.

`tests/setup.js` imports `@testing-library/jest-dom/vitest`, runs Testing Library `cleanup()` after each test and polyfills `window.matchMedia`, `HTMLElement.prototype.scrollIntoView` and `ResizeObserver` when jsdom lacks them.

## Commands

```bash
npm test             # vitest run — the full suite
npm run test:watch   # vitest in watch mode
npm run build        # vite build (also run by check.sh and CI)
npm run smoke        # browser smoke test against dist/ (build first)
./scripts/check.sh   # npm test "$@" then npm run build (same as npm run check)
```

The suite runs in parallel worker files and has no snapshot files.

## Suite inventory

Verified totals: **24 files / 367 tests** — 12 engine files with **252 tests** and 12 UI files with **115 tests**. A full run reported `Test Files 24 passed (24)`, `Tests 367 passed (367)`, duration around 5.2 s.

### Engine suites (`tests/engine/`, jsdom environment, no React)

| File | Tests | Focus |
| --- | ---: | --- |
| `board.test.js` | 29 | `cloneGrid`, `parseBoard` formats/errors, `initialCaptured` connectivity, `computeCapture` flood/order/invalid colours/immutability, `countCaptured` |
| `constants.test.js` | 7 | Documented constant values, `SPECIES` roster uniqueness/metadata/eyes/frozen state |
| `random.test.js` | 22 | LCG vectors, wrapping, `randomInt`, `normalizeSeed` numbers/strings/fallbacks, `deriveSeed` determinism |
| `scoring.test.js` | 22 | Multiplier caps, streak transitions/resets, capture points, fuel bonus, star thresholds and edges |
| `solver.test.js` | 36 | Completed boards, crafted optimal boards, depth/node limits, determinism, greedy tie-breaks and suboptimal cases, `findHintForPosition` feasible/infeasible fallbacks, performance sanity |
| `levels-campaign.test.js` | 14 | 12 frozen levels, size/species progression, name/tagline uniqueness, board shapes, solver-proven `par`, fresh configs and clamping |
| `levels-procedural.test.js` | 16 | Sizes 8–11, route growth, planned route validity, solver optimum `<= k`, determinism/variation across seeds, names and clamping |
| `engine-core.test.js` | 27 | `createGame`/`createGameFromConfig` defaults and validation, rejection priority and immutability, scoring/streak/stats/snapshots, win/loss events and cap behaviour |
| `engine-control.test.js` | 15 | `undoMove` restoration and rejections, `restartLevel` determinism, `nextLevel` progression and derived seeds |
| `engine-hints.test.js` | 20 | `previewMove`, `getStars`, `getHint` optimal/greedy/fallback, determinism under frozen state, campaign and procedural hint playthroughs |
| `storage.test.js` | 34 | `createSafeStorage`, `normalizeProgress` sanitisation, load/save round-trips, corrupt/throwing storage, `recordBestScore`, `recordResult` wins/losses/stars, `resetProgress` |
| `integration.test.js` | 10 | Barrel exports, end-to-end flow through `src/game/index.js`, engine source hygiene (no `Math.random`/clock, no dependencies) |

### UI suites (`tests/ui/`, jsdom; RTL for component suites)

| File | Tests | Focus |
| --- | ---: | --- |
| `animations-helpers.test.jsx` | 10 | Pure overlay/keyboard/format/species/focus helpers; `data-animations`; capture, score-bump and invalid-flash classes with timers; cleanup on destroy |
| `board-hud-palette.test.jsx` | 11 | Board cells and `role="img"` summary, alien eye counts and CSS variables, HUD values/progressbar/low fuel/streak, palette labels, previews and disabled states |
| `dialogs-a11y.test.jsx` | 8 | Help dialog semantics, content, closing/focus restore, Tab traps, backdrop close, landmarks and shortcut attributes |
| `gameplay.test.jsx` | 11 | Palette clicks update HUD/board/live region, streak chaining and resets, live best-score persistence, locked controls and rejected-move messages |
| `hint.test.jsx` | 7 | Toolbar/controller hints, hint highlighting, fuel-free hints, clearing on move/undo/restart, infeasible hint copy, recompute, locked calls |
| `keyboard.test.jsx` | 10 | Digits, out-of-range digits, `H`/`U`/`R`, uppercase, modifiers, editable targets, native Enter, Escape with dialogs, result overlays, listener removal |
| `lose-flow.test.jsx` | 6 | Lose overlay stats/focus/announcement, exactly-once loss recording, Try Again, Start from Level 1, initial lost `gameState`, no progress downgrades |
| `persistence.test.jsx` | 7 | Remount after win/loss, live best across sessions, corrupt JSON recovery, throwing storage, default `localStorage`, no updates after destroy |
| `start-controller.test.jsx` | 13 | Root/gameState validation, controller exposure, start overlay stats/labels/focus/Esc, Play without recreation, Start from Level 1, seed forwarding, landmarks, lifecycle/destroy |
| `store.test.js` | 13 | `createAppStore` shape/preload/standalone use, UI reducers, `progressSynced`, overlay and lock selectors, `attemptColor` thunk valid/invalid/locked |
| `undo-restart-levels.test.jsx` | 11 | Undo restore and rejection, Restart reset/focus, procedural replay seed, `nextLevel`, `startLevel` seeds/normalisation, Levels overlay listing, selection, closing and focus |
| `win-flow.test.jsx` | 8 | Win overlay stars/stats/focus/announcement, exactly-once recording, initial won state, 2-star and 1-star cases, Next Level, Replay, repeated wins |

## UI test harness (`tests/ui/helpers.jsx`)

The harness is shared by all UI suites and registers its own `afterEach` cleanup:

- `createMemoryStorage(initial)` — a `localStorage`-compatible object backed by a `Map` (plus `dump()`); `createThrowingStorage()` returns methods that always throw.
- `writeStoredProgress(storage, overrides)` / `readStoredProgress(storage)` — write or parse the `aliensGoHome.progress.v1` record.
- `mount(options)` — creates a container on `document.body`, calls `startGame(container, { storage, ...rest })` inside `act`, tracks the controller and removes the container + calls `controller.destroy()` after each test. `storage` defaults to a fresh memory storage unless explicitly passed (including `null`).
- `mountPlaying(options)` — mounts `mount({ gameState: createGame({ level: 1 }), animations: false, ...options })`, i.e. level 1 already started.
- `callController(fn)` — runs a controller call inside `act` and returns its result.
- `createNearWinState()` — `createGameFromConfig({ board: [['0','1'],['1','1']], moves: 2, speciesCount: 2, name: 'Test Field', tagline: 'Tiny test field' }, { level: 1 })`; charging species 1 captures all three aliens immediately.
- `createNearLossState()` — `createGameFromConfig({ board: ['01','10'], moves: 1, speciesCount: 2, name: 'Tiny Drift', tagline: 'Short on fuel' }, { level: 1 })`; one productive move empties fuel with an alien stranded.

Common patterns:

```js
const { container, controller, storage } = mountPlaying();
await userEvent.click(container.querySelector('[data-species="2"]'));

// Custom end-state: pass an engine state directly through the seam.
const won = chooseColor(createNearWinState(), 1).state;
const view = mount({ gameState: won, animations: false });
```

`startGame` validates a supplied `gameState` shallowly (`board`, `captured`, `status`, `level`, `score`, `movesLeft`, `history`) and marks the game as started, so result overlays open immediately and the persistence subscriber records the outcome once at startup.

## What each layer verifies

- **Engine:** rules, scoring math, solver optimality and limits, campaign par proofs, procedural route guarantees, state purity and storage sanitisation — directly through `src/game/index.js`.
- **Store:** `createAppStore` in isolation, including the `attemptColor` thunk's announcements, flashes and hint clearing, without any controller.
- **Controller and components:** rendered through `startGame(root, options)` and driven by real clicks, keyboard events or `controller.*` calls. Tests use `animations: false` unless they are specifically checking animation classes/timers with fake timers.
- **Persistence:** in-memory and throwing storage, remounting a fresh controller against the same storage, live best-score growth, exactly-once result recording and no work after `destroy()`.
- **Browser smoke (optional, separate from Vitest):** see below.

## Browser smoke test

`npm run smoke` runs `scripts/smoke.mjs`. Run `npm run build` first; the script serves `dist/`, starts a locally installed headless Chrome or Chromium and drives it over the Chrome DevTools Protocol. It runs 30 PASS/FAIL checks and exits non-zero if any check fails. If no compatible browser is found it prints a skip message and exits with code 0.

Checks performed against the built app:

1. The start overlay renders; Play enters the board with HUD values.
2. Following hints reaches a win; progress is written to `localStorage`; Next Level starts the next mission.
3. Undo restores a move; Help opens and Escape closes it; the Levels overlay opens, lists entries and closes; Restart resets the mission.
4. At a mobile viewport there is no horizontal overflow.
5. The manifest and icons load, and no page errors or console errors occur.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes to `master` and on pull requests. On `ubuntu-latest` with Node 22 and npm caching it runs `npm ci`, `npm test` and `npm run build`. The smoke test is not part of CI because hosted runners do not guarantee a matching Chrome binary.

## Adding tests

- Put engine tests in `tests/engine/*.test.js` and UI tests in `tests/ui/*.test.jsx`; use Vitest globals and deterministic seeds.
- For engine edge cases, import the specific module (for example `../src/game/scoring.js`) or use the public barrel; never mock engine modules.
- For UI tests, build custom positions with `createGameFromConfig` / `createGame` and the `gameState` option rather than mutating engine objects; assert through roles, labels and the documented `data-*` hooks; destroy any root you create manually.
- When adding a test that uses timers, use `vi.useFakeTimers()` and restore real timers afterwards; `mount` cleanup runs in `afterEach`.
- Keep the suite fast: the whole run targets a few seconds, so avoid real delays and large solver searches outside the solver/levels suites.

## Coverage notes

No coverage provider or threshold is configured and no coverage directory is committed (`coverage/` is gitignored). Coverage is tracked by behaviour: every public engine export has direct tests, every overlay and controller action has at least one UI test, and persistence has dedicated happy-path, corrupt-data and failure-mode tests.
