# UI and Components

The interface is a React 18 tree rendered by `startGame` inside a `react-redux` `Provider`. Components read state with selectors and act through the controller (passed down as a prop and shared via `GameContext`) or store thunks. All code lives under `src/components`, `src/hooks`, `src/utils` and `src/styles`; every icon is inline SVG and every visual is CSS.

## Component tree

```text
startGame(root) → <Provider store={store}><App controller animations /></Provider>
└── App (.app, data-animations, starfield, GameContext.Provider)
    ├── Header (.site-header)
    ├── main.game-shell
    │   ├── Hud (.hud, 5 cards)
    │   └── .game-layout
    │       ├── Board (.board-section → .board-frame → .board[role=img])
    │       │   └── cells (.cell) → Alien (inline SVG) + dome + dock check
    │       └── .side-panel
    │           ├── SpeciesPalette (.panel.palette)
    │           ├── Toolbar (.toolbar)
    │           └── StatusLine (.status-panel → #game-status)
    ├── Footer (.site-footer)
    └── Overlays (only the active overlay is mounted)
        ├── StartOverlay / HelpOverlay / LevelsOverlay / WinOverlay / LoseOverlay
        └── Modal (backdrop [data-overlay] + .modal[role=dialog])
```

`StarRating` is shared by Levels entries and the win screen. `icons.jsx` exports decorative SVG components: `LogoIcon`, `HelpIcon`, `LevelsIcon`, `UndoIcon`, `HintIcon`, `RestartIcon`, `PlayIcon`, `ArrowRightIcon`, `BoltIcon`, `CheckIcon`, `StarIcon` and `SatelliteIcon`; each has `aria-hidden="true"` and `focusable="false"`.

## Component reference

| File | Responsibility | Key hooks / attributes |
| --- | --- | --- |
| `src/app.jsx` | Bootstrap, store, controller, persistence subscriber | `root.__aliensGoHome`, `<App controller animations />` |
| `components/App.jsx` | Reads selectors, installs shortcuts, requests palette focus | `.app[data-animations="on"\|"off"]`, `GameContext` value `{ controller, requestSpeciesFocus }` |
| `components/GameContext.js` | Context + `useGameContext()` | Default `{ controller: null, requestSpeciesFocus: null }` |
| `components/Header.jsx` | Brand logo, `<h1>Aliens Go Home</h1>`, tagline, menu | `[data-action="help"]` "How to play", `[data-action="levels"]` "Levels"; `aria-haspopup="dialog"`; enabled only when started, playing and no overlay |
| `components/Hud.jsx` | Mission, fuel, rescued progress, score, streak cards | See HUD hooks below; progress bar `role="progressbar"` with `aria-valuemin/max/now` and `aria-label="Aliens rescued"`; low fuel `data-low="true"` at `movesLeft <= 3`; active streak card `data-active="true"` |
| `components/Board.jsx` | Board image, beam badge, cells and capture animation | `buildBoardSummary(game)`, `data-row/col/species/captured/home/beam`, `.board-frame--capture`, `.is-invalid`, `.cell--new`, `.board--capture` |
| `components/Alien.jsx` | Friendly SVG alien face with species body colours and 1–3 eyes, open-mouth grin when aboard | `.alien.alien--<id>`, optional `.alien--aboard`, `data-species-id`, `data-eyes`, `aria-hidden="true"` |
| `components/SpeciesPalette.jsx` | One button per active species with preview counts | `data-species`, `data-preview`, `data-hint`, `aria-keyshortcuts`, `aria-label`, `.is-beam`, `.is-hint`, `.is-invalid` |
| `components/Toolbar.jsx` | Undo, Hint and Restart buttons | `[data-action="undo"\|"hint"\|"restart"]`, `aria-keyshortcuts` `U`, `H`, `R`; active hint styling `.is-active` |
| `components/StatusLine.jsx` | Persistent polite live region ticker | `#game-status.status-line[role="status"][aria-live="polite"][aria-atomic="true"]` |
| `components/Footer.jsx` | Credit line and compact keyboard hint list | `.site-footer`, `ul[aria-label="Keyboard shortcuts"]` |
| `components/Modal.jsx` | Dialog shell: focus placement, Tab trap, optional focus restore and backdrop close | `.overlay[data-overlay]`, `.modal[role="dialog"][aria-modal="true"][aria-labelledby]`, `tabIndex={-1}` |
| `components/Overlays.jsx` | Switches on the active overlay id and renders one dialog | — |
| `components/StarRating.jsx` | Three-star display | `role="img"`, `aria-label` default `"N out of 3 stars"`, `.star[data-filled="true"\|"false"]` |
| `components/overlays/StartOverlay.jsx` | Hero, 3-step how-to, saved stats, Play / Start from Level 1 | `start-title`, `start-best`, `start-highest`, `start-rescued`, `[data-action="play"]`, `[data-action="start-level-1"]` |
| `components/overlays/HelpOverlay.jsx` | Rules, six-species legend, scoring, controls | `help-title`, `[data-action="close-help"]` "Got it" |
| `components/overlays/LevelsOverlay.jsx` | Unlocked level list up to 60 entries with stars | `levels-title`, `[data-level="n"]`, `aria-current="true"`, `[data-action="close-levels"]` "Close" |
| `components/overlays/WinOverlay.jsx` | Stars, score breakdown, Next Level / Replay Level | `win-title`, `win-score`, `win-bonus`, `win-best`, `win-captured`, `[data-action="next-level"]`, `[data-action="replay-level"]` |
| `components/overlays/LoseOverlay.jsx` | Out-of-fuel summary, Try Again / Start from Level 1 | `lose-title`, `lose-captured`, `lose-score`, `lose-best`, `[data-action="try-again"]`, `[data-action="lose-start-level-1"]` |

## DOM data hooks

Engine tests and browser automation rely on these stable attributes:

- **Overlays:** `[data-overlay="start" | "help" | "levels" | "win" | "lose"]` on the backdrop; only one exists at a time. `data-animations="on" | "off"` lives on `.app`, never on the root.
- **Actions:** `data-action` values are `help`, `levels`, `undo`, `hint`, `restart`, `play`, `start-level-1`, `close-help`, `close-levels`, `next-level`, `replay-level`, `try-again`, `lose-start-level-1`.
- **HUD:** `data-hud="level"`, `"level-name"`, `"tagline"` (when present), `"moves"`, `"captured"`, `"total"`, `"progress-fill"`, `"score"`, `"best"`, `"streak"`. Streak text is `×${streakMultiplier(streak)}` (so `×1` at rest). Low fuel sets `data-low="true"`.
- **Palette:** each button has `data-species={i}`, preview badge `data-preview={i}` showing `+{count}`, and `data-hint="true"` when it matches the active hint. Its accessible label is `Beam <Name>, <Colour>: would rescue <count> alien(s)`.
- **Board:** each cell has `data-row`, `data-col`, `data-species` (colour id), `data-captured` (`"true"`/`"false"`), `data-home` (`"true"` when captured), and `data-beam` (`"true"` when captured and matching the current beam colour). The `.board` is `role="img"` with `aria-label` built by `buildBoardSummary`: `Level <level> field, <cols> by <rows>. <captured> of <total> aliens aboard. Beam colour <Name>.` Custom properties `--rows`, `--cols` and `--board-aspect` drive the CSS grid.
- **Stats:** start overlay `data-stat="start-best" | "start-highest" | "start-rescued"`; win overlay `win-score`, `win-bonus`, `win-best`, `win-captured` (`"captured/total"`); lose overlay `lose-captured` (`"captured of total"`), `lose-score`, `lose-best`.
- **Levels:** each entry button has `data-level={n}` and `aria-current="true"` on the current mission. The meta text reads "Current mission", "Endless expedition" for procedural levels, or "Par N moves".
- **Live region:** `#game-status` is always rendered. Before any announcement (or after a game reset) it shows `DEFAULT_STATUS_MESSAGE`: "Pick a species to charge the homing beam. Rescue every alien before the fuel runs out."

## Controller and overlay priority

`startGame(root, options = {})` accepts `{ storage = globalThis.localStorage, seed, level, gameState, animations = true }`. It throws a `TypeError` if `root` lacks `appendChild` or if an explicit `gameState` fails shallow validation (non-empty `board`/`captured` arrays, string `status`, numeric `level`, `score`, `movesLeft`, array `history`). With `gameState` the mission starts immediately; otherwise the start overlay shows and Play enters the pre-created level (`options.level` or `progress.highestLevel`).

The controller stored at `root.__aliensGoHome` exposes `store`, `getEngineState()`, `getProgress()`, `getUiState()`, `start()`, `startLevel(level, { seed })`, `restartLevel()`, `nextLevel()`, `undo()`, `selectColor(color)`, `showHint()`, `openHelp()`, `openLevels()`, `closeOverlay()` and `destroy()`. `getUiState()` returns `{ ...ui, started, overlay, progress, animations, engineStatus }`.

Overlay priority comes from `computeOverlay(ui, engineStatus)`: `start` when `!started`; then `help`; then `levels`; then `win` when the engine status is `won`; then `lose` when `lost`; otherwise `null`. `openHelp()` / `openLevels()` only succeed when started, playing and no overlay is open, so dialogs never stack over the start, win or lose screens.

## Overlays and flows

| Overlay | Content | Primary / secondary actions | Initial focus | Dismissible |
| --- | --- | --- | --- | --- |
| `start` | Logo hero, pitch, three-step how-to, saved best/highest/rescued stats | `Play` (labelled `Continue Level N` when `highestLevel > 1`); `Start from Level 1` only when `highestLevel > 1` | Play button | No (Esc and backdrop ignored) |
| `help` | Three rules, six-species legend with eye counts, scoring and star summary, controls | `Got it` | Got it button | Yes — Got it, Esc, backdrop; focus returns to trigger |
| `levels` | Every unlocked level `1..min(highestLevel, 60)` with name, meta, stars and current marker; note when more than 60 exist | Each level button starts it immediately; `Close` | First `[data-level]` button | Yes — Close, Esc, backdrop; focus restored |
| `win` | "All aliens home!", level name, star rating, score / fuel bonus / best / rescued stats, "Next stop: Level N+1" | `Next Level`; `Replay Level` | Next Level button | No |
| `lose` | "Out of fuel!", stranded copy, rescued / score / best stats, tip | `Try Again`; `Start from Level 1` | Try Again button | No |

Starting, restarting, advancing or selecting a level focuses the first enabled species button. Play also enters the mission without recreating the board. After a result action the progress recording guard is re-armed for the next finished mission.

## Keyboard shortcuts

`useGameShortcuts(controller, { overlay, started, status, speciesCount, onRestart })` attaches a `window` `keydown` listener and removes it on unmount or destroy. Resolution is delegated to `resolveShortcut` in `src/utils/keyboard.js`:

- `1`–`6` (during play, with index below `speciesCount`) → `controller.selectColor(index)`. Unproductive or same-colour keys call the thunk and produce an invalid flash and live-region explanation; digits beyond the active species count are ignored.
- `U` / `u` → undo, `H` / `h` → hint, `R` / `r` → restart (uppercase works because Shift is not a blocking modifier).
- `Escape` closes `help` or `levels` via `controller.closeOverlay()`; it does nothing on start, win, lose or during normal play.
- When any overlay is open, all other game shortcuts are ignored; native button activation with `Enter` and `Space` continues to work.
- Shortcuts are ignored for `event.defaultPrevented`, when Ctrl, Meta or Alt is held, and when the target is an `input`, `textarea`, `select`, contenteditable host or anything inside an editable ancestor.

## Hooks and animation behaviour

- `useGameShortcuts` — global key listener described above.
- `useCaptureFlash(game, animations, duration = 480)` — compares consecutive engine states. When `board` is the same reference, `capturedCount` increased and `animations` is true, it marks newly captured cells in a `Set`; `Board` adds `.cell--new` to those cells and `.board--capture` / `.board-frame--capture` while active, then clears after 480 ms. Undo, restart, level changes and new games never trigger it.
- `useInvalidFlash(flash, animations, duration = 420)` — bound to the palette panel and the board frame. Each new flash with `kind: 'invalid'` adds the error class for 420 ms and, when `window.Element.animate` exists and reduced motion is not requested, plays a 380 ms six-keyframe translate shake. Used on rejected `attemptColor` moves and controller undo rejections, including locked states.
- `useScoreBump(score, animations, duration = 420)` — returns true for 420 ms after the score increases, adding `.is-bumping` to the HUD score number.

`animations: false` sets `data-animations="off"` on `.app`; the hooks skip timers, classes and Web Animations, and CSS disables all animations and transitions inside the app. All hook timers are cleared on cleanup, and `controller.destroy()` unmounts React, which removes the key listener and clears pending timers.

## Live announcements

The thunk and controller write plain sentences into `ui.announcement`, which `StatusLine` renders inside `#game-status`:

- Mission start/restart/next/level change: `Mission <level>: <name>. Charge the homing beam to rescue every alien before the fuel runs out.`
- Valid move: `Rescued <count> <Name>[s] for <points> points. Fuel <movesLeft> left. Score <score>.` — followed by ` All aliens are home!` on a win or ` The fuel is spent — <captured> of <total> aliens made it aboard.` on a loss.
- Locked or invalid move: `Moves are locked right now.`, `The beam is already <Name>.`, `<Name> can't reach the homing field yet.`, or `That beam can't be charged right now.`
- Hint: `Hint: charge the beam to <Name> to rescue <count> aliens.` when feasible, or `No guaranteed win with <fuel> fuel left. Try <Name> to rescue <count> aliens.` when not; `No hint available right now.` when the engine returns no hint or an unusable colour.
- Undo: `Undid the last move. Fuel <movesLeft> left. Score <score>.` or `Nothing to undo yet.`

## Styling entry

`src/app.jsx` imports `src/styles/index.css`, which imports `tokens.css`, `base.css`, `layout.css`, `components.css`, `board.css` and `overlays.css` in that order. No component imports external assets, fonts or icon libraries.
