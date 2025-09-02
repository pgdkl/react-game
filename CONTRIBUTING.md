# Contributing to Aliens Go Home

Thanks for helping improve the game. This guide covers local setup, the conventions enforced by the codebase and the checks expected before a pull request.

## Setup

1. Install Node.js 20 or newer (CI uses Node 22) and npm.
2. Run `npm install`.
3. Run `npm run dev` and open <http://localhost:5173>.
4. Run `npm test` once to confirm all 24 test files pass (367 tests, roughly five seconds).

No environment variables, backend services or external assets are required.

## Architecture conventions

### Engine (`src/game/**`) — pure, immutable, deterministic

- Keep every engine module in plain ES modules with JSDoc, single quotes, semicolons and 2-space indentation. The engine has no runtime dependencies beyond relative engine modules.
- Never call `Math.random` or read the clock inside `src/game/**`. Randomness comes from explicit uint32 state passed in and returned (`nextRandom`, `randomInt`, `normalizeSeed`, `deriveSeed`). Tests scan engine sources for `Math.random` and clock access.
- Treat inputs as frozen. Return new arrays/objects on success; on a top-level rejected move (`chooseColor`, `undoMove`) return the exact same state reference unchanged.
- Board helpers live in `board.js` (`parseBoard`, `initialCaptured`, `computeCapture`, `countCaptured`, `cloneGrid`). Scoring formulas live only in `scoring.js`; the UI formats multipliers through the engine's `streakMultiplier`.
- Rejected move reasons are part of the contract: `'not-playing'`, `'invalid-color'`, `'same-color'`, `'no-capture'`.
- Events are plain objects in `state.lastEvents`: `beam`, `bonus`, `won`, `lost` and `undo`.

### Solver (`src/game/solver.js`)

- `solveOptimal` must only return a result it has proven optimal: iterate depth limits from the admissible lower bound (distinct uncaptured colours), exhaust each depth with a per-iteration transposition table and return `null` when `maxDepth` or `maxNodes` is exhausted before proof.
- Keep the component-graph representation (monochromatic regions as BigInt masks). It mirrors `computeCapture` and keeps hints fast on 11×11 boards.
- `greedySolution` must always terminate with a productive sequence that captures the board.
- Solver changes need tests for optimality, crafted edge boards, determinism, node-budget fallback and performance sanity. Campaign tests assert every level's optimum equals `par`, and procedural tests assert the planned route clears the board.

### Redux store (`src/store/**`)

- The store is created by `createAppStore` from three reducers: `game` (engine state), `ui` (`started`, `helpOpen`, `levelsOpen`, `hint`, `flash`, `announcement`) and `progress` (normalised persisted progress).
- Engine transitions happen outside reducers. `gameReplaced` swaps in the next engine state wholesale; `progressSynced` normalises the payload.
- User move rules live in the `attemptColor` thunk so palette clicks, keyboard digits and controller calls share one path. It must lock moves whenever there is no game, `started` is false, any overlay is open or `status !== 'playing'`.
- Do not add persistence middleware or side effects to reducers. Persistence belongs to the controller closure in `src/app.jsx`.
- Selectors are plain functions in `src/store/selectors.js`. Overlay priority is fixed: `start` → `help` → `levels` → `win` → `lose` → `null`.

### Components, hooks and utilities (`src/components`, `src/hooks`, `src/utils`)

- Use semantic HTML and real `<button type="button">` elements. Every icon is decorative inline SVG with `aria-hidden="true"` and `focusable="false"`; controls always expose visible text.
- Keep the DOM contract stable: `data-action`, `data-hud`, `data-stat`, `data-species`, `data-preview`, `data-hint`, `data-level`, `data-row`, `data-col`, `data-captured`, `data-home`, `data-beam`, `data-overlay` and `#game-status`. Tests and the smoke script rely on them.
- Never signal species by colour alone. Always pair the colour with the species name and colour name; alien faces also differ by eye count (1, 2 or 3 eyes).
- Dialogs use the shared `Modal` component: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, initial focus on the primary action, Tab trapping and focus restoration for dismissible dialogs. Only Help and Levels respond to Escape and backdrop clicks.
- Keyboard handling is resolved by the pure `resolveShortcut` helper in `src/utils/keyboard.js` and attached by `useGameShortcuts`. Ignore modified presses, editable targets and game shortcuts while any overlay is open.
- Announce every meaningful change in `#game-status` (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`).
- Animate only through the hooks and CSS classes. `animations: false` sets `data-animations="off"` on `.app`; hooks must skip timers and classes and clear pending timers on cleanup.

### Styles (`src/styles/**`)

- Define colours, fonts, spacing, radii, shadows, motion and z-index values as custom properties in `tokens.css`. Use tokens in other stylesheets instead of ad-hoc values.
- Species colours derive from `src/game/constants.js` and are mirrored as `--species-0`…`--species-5` tokens plus inline `--species-hex`, `--species-dark` and `--species-accent` variables from `src/utils/species.js`.
- Use system font stacks only; do not add external fonts, images, icon libraries or CDNs.
- Keep `@media (prefers-reduced-motion: reduce)` and `.app[data-animations='off']` opt-outs working, keep `:focus-visible` rings visible and keep interactive targets at least 44px tall.
- Check layouts at 360px, 390px, 768px and 1280px; there must be no horizontal overflow on small screens.

### Code style

- 2-space indentation, LF line endings, UTF-8 and a final newline (see `.editorconfig`).
- Single quotes and semicolons in JavaScript; `.jsx` for components, `.js` for the engine, store and helpers.
- Match the existing comment style: module header describing responsibilities, short JSDoc for exported functions.
- `tests/ui/helpers.jsx` is shared harness code, not a test file; name new test files `*.test.js` or `*.test.jsx`.

## Writing tests

### Engine tests (`tests/engine/*.test.js`)

- Import public APIs from `../src/game/index.js` (use direct module imports when testing a specific module's edge cases). Tests use Vitest globals (`describe`, `it`, `expect`) and no snapshots.
- Use deterministic seeds. Never depend on the clock or `Math.random`.
- Craft small boards as digit strings, for example `['010', '101', '010']` or nested arrays, and pass them to `parseBoard`, `solveOptimal` or `createGameFromConfig`.
- Cover rejection paths, immutability (pass deeply frozen inputs), score/streak transitions, star thresholds, storage corruption and the node-budget fallbacks.

### UI tests (`tests/ui/*.test.jsx`)

- Use the harness in `tests/ui/helpers.jsx`: `mount(options)` creates an in-memory storage, a container on `document.body`, calls `startGame` inside `act` and registers automatic cleanup; `mountPlaying()` starts level 1 with `animations: false`; `callController(fn)` wraps controller calls in `act`.
- Pass `gameState` to `startGame` to open a specific position or result state. Build custom boards with `createGameFromConfig({ board, moves, speciesCount, name, tagline }, { level })` from the engine rather than editing engine objects by hand.
- Use `animations: false` for ordinary behaviour tests and dedicated fake-timer tests for the animation hooks.
- Prefer `@testing-library/user-event` for clicks and typing, and query by role, accessible name or the documented data hooks.
- Always clean up: `mount` does this automatically; call `controller.destroy()` yourself for manually created roots and avoid leaking timers or window listeners.

## Running checks

Run these before opening a pull request:

```bash
npm test             # all engine and UI tests via Vitest
npm run build        # production build into dist/
npm run smoke        # after a build; needs local Chrome/Chromium, otherwise skips
./scripts/check.sh   # npm test "$@" then npm run build (same as npm run check)
```

The browser smoke test is optional on machines without Chrome. CI runs `npm ci`, `npm test` and `npm run build` on Node 22 for pushes to `master` and pull requests.

## Commits and pull requests

- Use Conventional Commits with a clear scope: `feat(engine): ...`, `fix(ui): ...`, `test(engine): ...`, `test(ui-tests): ...`, `refactor(store): ...`, `style(styles): ...`, `docs: ...`, `chore(ci): ...`.
- Keep commits focused: engine rules and their tests together, UI behaviour and its tests together, documentation updates alongside the behaviour they describe.
- Update the relevant files in `docs/` when you change public behaviour, state shape, controller methods, DOM hooks, scoring, levels or tooling. Keep `docs/CHANGELOG.md` current under `[Unreleased]`.
- Do not add a licence file or claim licensing terms for the original 2019 scaffold; see [NOTICE](NOTICE).

## Project documentation

- [README.md](README.md) — overview and quick start
- [NOTICE](NOTICE) — credits, asset provenance and dependency licences
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system layers and data flow
- [docs/GAME_ENGINE.md](docs/GAME_ENGINE.md) — engine API reference
- [docs/UI_AND_COMPONENTS.md](docs/UI_AND_COMPONENTS.md) — components, hooks and DOM contract
- [docs/STATE_MANAGEMENT.md](docs/STATE_MANAGEMENT.md) — Redux store, thunks and persistence
- [docs/TESTING.md](docs/TESTING.md) — test suites and commands
