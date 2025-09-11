# Architecture

Aliens Go Home is a single-page static web app. A pure, deterministic puzzle engine owns every rule; a small Redux Toolkit store holds the current engine state, transient interface flags and persisted progress; React renders the interface; and a closure-based controller in `src/app.jsx` wires the DOM root, keyboard/timers and `localStorage` together.

## Repository layout

```text
.
├── index.html                  Vite entry: #root, title, meta, manifest and icons
├── package.json                name aliens-go-home, version 0.2.0, type module
├── vite.config.js              React plugin, base './', Vitest jsdom config
├── .editorconfig               2-space UTF-8 LF
├── public/
│   ├── favicon.svg             Custom alien-face favicon
│   ├── icons/                  icon-192.png, icon-512.png, apple-touch-icon.png
│   └── manifest.json           Installable web-app manifest
├── scripts/
│   ├── check.sh                npm test then npm run build
│   └── smoke.mjs               Headless-browser smoke test against dist/
├── src/
│   ├── main.jsx                startGame(document.getElementById('root'))
│   ├── app.jsx                 startGame controller, persistence, root mount
│   ├── game/                   Pure engine (no React, no DOM, no dependencies)
│   ├── store/                  Redux Toolkit slices, selectors and thunks
│   ├── components/             React components and overlays/ dialogs
│   ├── hooks/                  Shortcut and animation hooks
│   ├── utils/                  Pure UI helpers
│   └── styles/                 tokens, base, layout, components, board, overlays
├── tests/
│   ├── setup.js                jest-dom, cleanup and browser polyfills
│   ├── engine/                 12 Vitest suites (252 tests)
│   └── ui/                     12 Vitest suites (115 tests) + helpers.jsx
├── docs/                       Architecture and reference documentation
└── .github/workflows/          ci.yml and deploy.yml
```

## Layers

| Layer | Location | Responsibility | Depends on |
| --- | --- | --- | --- |
| Engine | `src/game/` | Board parsing, flood capture, scoring, solver, level generation, immutable state transitions, progress storage helpers | Nothing outside `src/game/` |
| Redux store | `src/store/` | Three slices (`game`, `ui`, `progress`), selectors, `attemptColor` thunk | Engine modules, Redux Toolkit |
| UI components | `src/components/`, `src/hooks/`, `src/utils/` | Render state, dispatch thunk/controller calls, manage focus and animations | Engine metadata, store selectors, React, React Redux |
| Controller | `src/app.jsx` | Bootstrap React root, expose `root.__aliensGoHome`, coordinate game replacement, announcements, persistence | Engine, store, React DOM |
| Styling | `src/styles/` | Tokens and component styles imported by `src/app.jsx` | CSS only, no external assets |
| Tests | `tests/engine/`, `tests/ui/` | Deterministic engine verification and DOM/controller integration | Vitest, jsdom, Testing Library |

The engine never imports React, the store, the DOM or storage globals. Storage helpers accept a storage-like object (or `undefined`) and never touch `window.localStorage` themselves; the controller resolves the browser default defensively.

## Unidirectional data flow

```text
pointer click / keyboard digit / controller.selectColor(color)
        │
        ▼
attemptColor(color) Redux thunk  ──►  reads overlay, started, status
        │                                   │ locked or rejected?
        │                                   ├─► UI flash { kind: 'invalid' } + live announcement
        │                                   │
        ▼ valid                             ▼
chooseColor(game, color)  (pure engine, returns next state + events)
        │
        ▼
store.dispatch(gameReplaced(next))  ──►  reducer replaces state.game
        │
        ├─► React re-renders via useSelector (Hud, Board, SpeciesPalette, StatusLine)
        │
        └─► store.subscribe(syncPersistence) in controller closure
                 ├─► live best score: recordBestScore(storage, score)
                 └─► finished game once: recordResult(...) guarded by pendingRecord
                          │
                          ▼
                 dispatch(progressSynced(saved)) ──► HUD best / overlays update
```

Additional flows:

- **Keyboard**: `useGameShortcuts` resolves keys with the pure `resolveShortcut` helper and calls controller methods (`selectColor`, `undo`, `showHint`, `restartLevel`, `closeOverlay`).
- **Controller level actions**: `startLevel`, `restartLevel` and `nextLevel` compute a fresh engine state with the engine, dispatch `gameReplaced`, reset `ui` flags via `uiResetForGame({ started: true })`, set `pendingRecord = true` and announce the mission intro.
- **Undo and hints**: `controller.undo()` calls `undoMove(engine)`, dispatches the restored state, clears hints and announces; `controller.showHint()` calls `getHint(engine)` and stores the hint in `ui.hint` without changing the engine.
- **Dialogs**: `Modal` and the overlay components dispatch nothing directly. They call controller methods (`start`, `startLevel`, `nextLevel`, `restartLevel`, `openHelp`, `openLevels`, `closeOverlay`), which update the `ui` slice.

## State shape

The Redux root state has exactly three keys.

```js
{
  game: null | {
    level, levelName, tagline, rows, cols, speciesCount,
    board,                    // number[][] immutable
    captured,                 // boolean[][]
    capturedCount, totalAliens,
    beamColor,
    moves, movesLeft,
    score, status,            // 'playing' | 'won' | 'lost'
    streak, maxStreak, winningBonus,
    history,                  // array of undo snapshots
    seed, rngState, procedural,
    stats: { moves, aliens, undos, maxCapture, maxStreak },
    lastEvents               // e.g. [{ type: 'beam', ... }]
  },
  ui: {
    started, helpOpen, levelsOpen,
    hint,                     // null | { color, solution, moves, feasible, optimal }
    flash,                    // null | { kind: 'capture'|'invalid'|'undo', nonce, ... }
    announcement              // text mirrored into the live region
  },
  progress: {
    bestScore, highestLevel, lastPlayedLevel,
    gamesWon, totalAliensRescued,
    starsByLevel              // { "1": 3, ... }
  }
}
```

The engine state shape is produced by `createGame` / `createGameFromConfig`; see [GAME_ENGINE.md](GAME_ENGINE.md) for field semantics and snapshot details.

## Controller API

`startGame(root, options = {})` is exported from `src/app.jsx`. It validates that `root` supports `appendChild`, reads progress, creates or adopts the engine state, builds the store, subscribes persistence, renders `<Provider store={store}><App controller={controller} /></Provider>` with React 18 `createRoot`, clears prior root content and stores the controller at `root.__aliensGoHome`.

Options: `{ storage = globalThis.localStorage, seed, level, gameState, animations = true }`. Supplying `gameState` starts the mission immediately (`started: true`); otherwise the level defaults to `normalizeLevel(level ?? progress.highestLevel)`, the start overlay is shown and Play enters that pre-created board.

| Member | Behaviour |
| --- | --- |
| `store` | The Redux store instance |
| `getEngineState()` | `store.getState().game` |
| `getProgress()` | `store.getState().progress` |
| `getUiState()` | UI slice fields plus computed `overlay`, `progress`, `animations` and `engineStatus` |
| `start()` | Enters the mission view without recreating the board; clears hint; announces mission intro |
| `startLevel(level, { seed } = {})` | Creates a fresh game for the normalised level and resets UI for play |
| `restartLevel()` | Restarts the current mission fresh (procedural boards keep the same seed) |
| `nextLevel()` | Starts `level + 1` with a derived seed |
| `undo()` | Undoes the last move while playing; returns `{ undone, reason? }` |
| `selectColor(color)` | Dispatches `attemptColor(color)`; returns `{ moved, reason? }` |
| `showHint()` | Computes and stores a hint while playing; returns the hint object or `null` |
| `openHelp()` / `openLevels()` | Open a dialog only while started, playing and no overlay is open; return boolean |
| `closeOverlay()` | Closes Help or Levels if open; returns boolean |
| `destroy()` | Idempotently unmounts React, unsubscribes persistence, removes the controller and clears the root |

Overlay priority is computed by `computeOverlay`: `start` when not started, then `help`, then `levels`, then `win` when status is `won`, then `lose` when status is `lost`, otherwise `null`.

## Design principles

1. **Rules live in one pure place.** Scoring, capture flooding, level generation and the solver are independent of React and Redux and are unit-tested directly.
2. **State is replaced, never mutated.** Engine transitions return new objects and `gameReplaced` swaps them into the store wholesale.
3. **Effects live at the edges.** Persistence, timers, DOM focus and the window key listener live in the controller closure, hooks or the `Modal` component — not in reducers.
4. **The controller is testable through the DOM.** Every user-facing flow can be driven through buttons, keyboard events or `root.__aliensGoHome`, which is how the 115 UI tests and the smoke script exercise the app.
5. **Determinism by construction.** Seeded LCG randomness and FNV-1a-derived seeds make procedural boards identical for identical `(level, seed)` inputs; nothing in the engine reads the clock or `Math.random`.
6. **Static-first deployment.** Vite builds relative asset URLs (`base: './'`), there is no router or backend, and the built `dist/` folder can be served from any subpath or static host.

## Related documentation

- [GAME_ENGINE.md](GAME_ENGINE.md) — engine modules and API reference
- [STATE_MANAGEMENT.md](STATE_MANAGEMENT.md) — Redux slices, thunk flow and persistence semantics
- [UI_AND_COMPONENTS.md](UI_AND_COMPONENTS.md) — component tree, DOM hooks and overlays
- [TESTING.md](TESTING.md) — test suites, harness and CI
- [DEPLOYMENT.md](DEPLOYMENT.md) — build output and hosting
