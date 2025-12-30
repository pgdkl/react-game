# State Management

Aliens Go Home uses Redux Toolkit for three small, plain slices. The pure engine computes transitions; reducers only swap state in; a thunk translates move outcomes into UI feedback; and the controller closure in `src/app.jsx` handles persistence, announcements tied to lifecycle actions, focus and cleanup.

## Store

`createAppStore({ engineState, progress, startOptions } = {})` in `src/store/index.js` calls `configureStore` with:

- `reducer: { game: gameReducer, ui: uiReducer, progress: progressReducer }`
- `preloadedState`: `game` is `engineState` (default `null`); `ui` is `{ ...initialUiState, started: Boolean(startOptions.started) }`; `progress` is `normalizeProgress(progress)`.
- `middleware`: default middleware with `serializableCheck: false` and `immutableCheck: false` (engine outputs are validated by engine tests, and default middleware stays fast in tests).
- `devTools: false`.

The store has no controller dependency and no persistence middleware; it can be imported and tested on its own.

## Slices and actions

### `game` slice — `src/store/gameSlice.js`

| Item | Detail |
| --- | --- |
| Initial state | `null` (preloaded by `createAppStore`) |
| Reducer | `gameReplaced(state, action)` → returns `action.payload` (the next engine state from `createGame`, `chooseColor`, `undoMove`, etc.) |
| Exports | `gameReplaced`, `selectGame(state) => state.game`, `selectEngineStatus(state) => state.game ? state.game.status : null` |

### `ui` slice — `src/store/uiSlice.js`

Initial state: `{ started: false, helpOpen: false, levelsOpen: false, hint: null, flash: null, announcement: '' }`.

| Action | Effect |
| --- | --- |
| `startedSet(bool)` | Sets `started` |
| `helpOpened()` | Sets `helpOpen = true`, `levelsOpen = false` |
| `helpClosed()` | Sets `helpOpen = false` |
| `levelsOpened()` | Sets `levelsOpen = true`, `helpOpen = false` |
| `levelsClosed()` | Sets `levelsOpen = false` |
| `overlayClosed()` | Sets both `helpOpen` and `levelsOpen` to `false` |
| `hintSet(hint)` | Stores an object payload as `hint`, otherwise `null` |
| `hintCleared()` | Sets `hint = null` |
| `flashSet(flash)` | Stores an object payload as `flash`, otherwise `null` |
| `flashCleared()` | Sets `flash = null` |
| `announcementSet(text)` | Stores a string as `announcement`, otherwise `''` |
| `uiResetForGame({ started })` | Sets `started` (default `true`), closes both dialogs, clears `hint`, `flash` and `announcement` |

Selectors exported from the slice: `selectUi`, `selectStarted`, `selectHelpOpen`, `selectLevelsOpen`.

### `progress` slice — `src/store/progressSlice.js`

Initial state is `normalizeProgress(undefined)`. `progressSynced(payload)` returns `normalizeProgress(action.payload)`. Selector: `selectProgress`.

### Cross-slice selectors — `src/store/selectors.js`

Re-exports the slice selectors and adds:

- `selectOverlay(state)` → `computeOverlayFromState(state)`: `'start'`, `'help'`, `'levels'`, `'win'`, `'lose'` or `null`.
- `selectHint(state)`, `selectFlash(state)`, `selectAnnouncement(state)`, `selectSpeciesCount(state)`.
- `selectControlsLocked(state)` → true when there is no game, `started` is false, any overlay is active or `game.status !== 'playing'`.

## `attemptColor` thunk — `src/store/thunks.js`

`attemptColor(color)` is the single move entry point for palette clicks (through `controller.selectColor`), keyboard digits and controller calls. It returns `{ moved, reason? }`.

1. **Read context.** `getState()` supplies `game`, `ui` and the computed overlay. The thunk treats the move as locked when there is no game, `ui.started` is false, `overlay !== null` or `game.status !== 'playing'`. The reason is `'not-playing'` when the game is absent or finished, otherwise `'locked'`.
2. **Locked path.** Dispatches `flashSet({ kind: 'invalid', species: Number.isInteger(color) ? color : null, reason, nonce: nextFlashNonce() })` and `announcementSet('Moves are locked right now.')`; returns `{ moved: false, reason }`.
3. **Engine call.** `chooseColor(game, color)` decides legality. On rejection the thunk maps the engine reason to a message:
   - `'same-color'` → `The beam is already <Name>.`
   - `'no-capture'` → `<Name> can't reach the homing field yet.`
   - anything else (`'invalid-color'`, `'not-playing'`) → `That beam can't be charged right now.`

   It dispatches an invalid `flashSet` (with `species` only when the colour resolved to a known species) and `announcementSet(message)`, then returns `{ moved: false, reason }`. No fuel is spent.
4. **Valid path.** Replaces `game` with one `gameReplaced(next)` dispatch. From the new `lastEvents` it reads the `beam` event for `count`, `points` and `streak` (falling back to `next.streak`). It builds the message:

   `Rescued <count> <Name><s?> for <points> points. Fuel <movesLeft> left. Score <score>.`

   appending ` All aliens are home!` on a win, or ` The fuel is spent — <capturedCount> of <totalAliens> aliens made it aboard.` on a loss. It dispatches `hintCleared()`, a capture flash `{ kind: 'capture', species, count, points, streak, nonce }` and `announcementSet(message)`, then returns `{ moved: true }`.

`nextFlashNonce()` is a module-level monotonic counter shared with the controller, so repeated flashes always have a distinct `nonce` and hooks can retrigger effects.

## Controller-driven actions

The controller in `src/app.jsx` owns everything that is not a single thunk move:

| Method | Engine work | Store updates | Announcement |
| --- | --- | --- | --- |
| `start()` | None (uses the pre-created game) | `startedSet(true)` if needed, `hintCleared()` | Mission intro |
| `startLevel(level, { seed })` | `createGame({ level: normalizeLevel(level), seed })` | `gameReplaced(next)`, `uiResetForGame({ started: true })`; re-arms `pendingRecord` | Mission intro |
| `restartLevel()` | `restartLevel(current)` (same level and seed) | Same as `startLevel`; re-arms `pendingRecord` | Mission intro |
| `nextLevel()` | `nextLevel(current)` (level + 1, derived seed) | Same as `startLevel`; re-arms `pendingRecord` | Mission intro |
| `undo()` | `undoMove(game)` while started, playing and no overlay | `gameReplaced(next)`, `hintCleared()`, flash `{ kind: 'undo', nonce }`; rejections flash invalid | `Undid the last move. Fuel N left. Score S.` or `Nothing to undo yet.` / `Moves are locked right now.` |
| `showHint()` | `getHint(game)`; stores result in `ui.hint` | `hintSet(hint)` or announcement only | Feasible/infeasible hint text or `No hint available right now.` |
| `openHelp()` / `openLevels()` | Guard: started, playing, overlay `null` | `helpOpened()` / `levelsOpened()` | — |
| `closeOverlay()` | — | `overlayClosed()` when Help or Levels is open | — |
| `selectColor(color)` | Delegates to `attemptColor` thunk | Thunk dispatches | Thunk messages |
| `destroy()` | — | Unsubscribes persistence, unmounts React, removes `root.__aliensGoHome`, clears root | — |

Mission intro text is `Mission <level>: <name>. Charge the homing beam to rescue every alien before the fuel runs out.`

## Persistence subscriber — exactly once

Persistence runs inside the `startGame` closure, not in the store:

- On startup the controller loads `progress = loadProgress(storage)`, creates the store with preloaded progress, then sets `pendingRecord = true`, `lastBestSaved = progress.bestScore` and `syncing = false`.
- It calls `unsubscribe = store.subscribe(syncPersistence)` and invokes `syncPersistence()` once immediately, **before** `createRoot(root).render(...)`. An already-finished `gameState` therefore records its result once at startup and the first render already sees the updated progress.
- `syncing` prevents re-entrant dispatches from the subscriber; `destroyed` stops all work after `destroy()`. `sameProgress` compares every progress field and the star map before dispatching.

`syncPersistence()` does two things:

1. **Live best score.** If `engine.score` is finite, greater than `state.progress.bestScore` and greater than `lastBestSaved`, it updates `lastBestSaved`, calls `recordBestScore(storage, engine.score)` (which floors the score and only raises the stored best) and dispatches `progressSynced(updatedBest)` when the record differs. This makes the HUD's "Best" grow mid-mission without waiting for a win.
2. **Finished mission, once.** When `pendingRecord` is true and `engine.status` is `'won'` or `'lost'`, it sets `pendingRecord = false` **before** saving, then calls:

   ```js
   recordResult(storage, {
     level: engine.level,
     score: engine.score,
     won: engine.status === 'won',
     stars: getStars(engine),
     aliensRescued: engine.stats.aliens,
   })
   ```

   `recordResult` re-reads storage, so it never overwrites a newer live best with stale store data. The controller raises `lastBestSaved` to at least the returned `bestScore` and dispatches `progressSynced(saved)` if the store's progress differs. A win increments `gamesWon`, unlocks `level + 1`, sets `lastPlayedLevel`, keeps the best star rating per level and adds rescued aliens; a loss only updates `lastPlayedLevel`, best score and rescued total.

`pendingRecord` is re-armed only by `startLevel`, `restartLevel` and `nextLevel` (which create a fresh mission). `start()` does not create a new mission. Consequently: a finished game is recorded once, replaying the level or advancing re-enables recording for the next outcome, calling controller methods after `destroy()` is a no-op, and a corrupted or throwing storage never crashes the UI.

## Testing the state layer

- `tests/ui/store.test.js` (13 tests) exercises `createAppStore` without the controller: initial shape, preloading, `gameReplaced`, all UI reducers including defensive payloads, `progressSynced` normalisation, overlay priority, `selectControlsLocked` and the `attemptColor` thunk for valid, rejected and locked moves.
- Controller and persistence semantics are covered in `start-controller.test.jsx`, `win-flow.test.jsx`, `lose-flow.test.jsx`, `persistence.test.jsx`, `undo-restart-levels.test.jsx`, `hint.test.jsx`, `keyboard.test.jsx` and `animations-helpers.test.jsx`, using the shared `tests/ui/helpers.jsx` harness with in-memory and throwing storage objects.

## Why engine logic stays outside reducers

- **Purity and determinism.** Engine modules are plain functions over plain data and are tested directly (252 engine tests). Reducers stay trivial (`return action.payload`), so Redux DevTools, time-travel and store unit tests cannot diverge from game rules.
- **Solver work is not reducer work.** Hints run an IDA* search with node budgets; reducers must remain synchronous, cheap and free of side effects.
- **No Immer overhead or mutation risk.** The engine already returns fresh, immutable states; swapping them wholesale avoids drafting large `captured` grids through Immer.
- **Persistence belongs to the edge.** Storage reads/writes, the once-only result guard, timers, focus and DOM listeners live in the controller closure and can be disabled or replaced in tests via `storage`.
- **Single move path.** Keeping move legality in `attemptColor` and the engine means mouse, touch and keyboard all produce identical flashes, announcements and state transitions.
