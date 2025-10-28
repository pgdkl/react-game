# Frequently Asked Questions

### How do I play?

The homing beam starts on the species in the top-left cell, and every same-species alien orthogonally connected to it is already aboard. Pick a **different** species that touches your rescued territory; its connected group beams aboard, you spend 1 fuel and the beam changes to that species' colour. Rescue every alien before fuel hits zero. Every move must rescue at least one alien.

### Why is a species button disabled or my move rejected?

The palette disables a button when charging it cannot make a legal move, and the engine rejects illegal moves with a reason:

- **It is the current beam species** (`same-color`): the label says "Beam *Name*" and clicking or pressing its digit announces "The beam is already *Name*." Switch to a different species.
- **That species cannot reach your rescued territory** (`no-capture`): the button shows `+0`, and the message is "*Name* can't reach the homing field yet." Its aliens are not orthogonally adjacent to any rescued cell or chain of their own colour touching one.
- **A dialog is open, the mission has not started, or it has finished** (`locked` / `not-playing`): the start, help, levels, win and lose overlays lock the palette and tools, and the message is "Moves are locked right now." Close dismissible dialogs or choose the overlay's action.
- **An invalid colour id** (`invalid-color`): only indices `0..speciesCount-1` exist for the mission ("That beam can't be charged right now."). Keyboard digits above the active species count are ignored entirely.

Rejected moves never cost fuel or change your score. Keyboard digits still call the controller even when the button is disabled, which is why you get an explanation instead of silence.

### How does scoring work?

For a move rescuing `count` aliens, the base is `count × 10 + (count − 1) × 5`, multiplied by the swarm multiplier after the move. A single alien is 10 points with no multiplier. Two aliens are `25 × 2 = 50` on the first swarm. Every unused fuel unit on a winning mission adds 25 points (`winningBonus`).

### What is the swarm streak multiplier?

Rescuing **2 or more** aliens in one move grows the streak by 1; rescuing exactly **1** resets it to 0. The multiplier for that move is `min(1 + streakAfterMove, 5)`:

| Situation | Streak after | Multiplier |
| --- | ---: | ---: |
| Single alien rescue | 0 | ×1 |
| First swarm (2+ aliens) | 1 | ×2 |
| Second consecutive swarm | 2 | ×3 |
| Third consecutive swarm | 3 | ×4 |
| Fourth and later consecutive swarms | 4+ | ×5 (capped) |

The streak is shown in the HUD as `×N` (so `×1` at rest) and the card glows when active. Undo restores the previous streak and best streak.

### How do I earn stars?

Stars depend only on fuel left after the winning move versus the mission's starting fuel:

- **3 stars:** remaining fuel ≥ `ceil(totalFuel × 0.35)`
- **2 stars:** remaining fuel ≥ `max(1, ceil(totalFuel × 0.15))`
- **1 star:** any other win, including finishing with 0 fuel left

For level 1 (6 fuel) that means 3+ fuel left for 3 stars and 1–2 for 2 stars. Stars are saved per level and never downgrade on a worse replay.

### Can I win on my last unit of fuel?

Yes. Winning is checked first: if the final alien comes aboard on the move that drops fuel to 0, the mission is `won`, the fuel bonus is `0 × 25 = 0`, and you still earn at least 1 star. You only lose when fuel reaches 0 with aliens still stranded.

### How many levels are there?

There are **12 campaign levels** with fixed boards and solver-proven optimal `par` values: First Contact, Moonbeam, Asteroid Alley, Cryo Pods, Nebula Drift, Comet Tail, Star Nursery, Wormhole Run, Galactic Core, Void Garden, Gravity Well and Homebound. From **level 13** the game generates endless procedural levels: board sizes cycle 8–11, all six species are used, the planned route grows from 14 to 26 moves, fuel is route length + 2, and `par` is the planned route length (not claimed optimal). Procedural levels are deterministic for a given level number and seed. The Levels dialog lists unlocked levels up to 60 entries with a note if more are unlocked; Continue on the start screen always jumps to your highest unlocked level.

### Where is my progress saved, and how do I reset it?

Progress is saved in `localStorage` under the key `aliensGoHome.progress.v1` as JSON:

```json
{
  "bestScore": 0,
  "highestLevel": 1,
  "lastPlayedLevel": 1,
  "gamesWon": 0,
  "totalAliensRescued": 0,
  "starsByLevel": {}
}
```

- Best score is saved live whenever your current score exceeds the stored best; wins and losses are recorded once when the mission finishes.
- To reset manually, open your browser's developer tools → Application → Local Storage for the site and delete `aliensGoHome.progress.v1`, or use the browser's "Clear site data" option. You can also call `resetProgress(storage)` from `src/game/storage.js`.
- Storage failures (private-mode restrictions, full quota, corrupt JSON) are swallowed by the storage helpers; progress simply falls back to defaults or stops persisting without crashing the game.
- Progress is scoped to the origin, so `localhost:5173` and a deployed URL keep separate saves.

### What are the controls and keyboard shortcuts?

Click or tap a species button, or press `1`–`6` for species index 1–6. Press `U` or the Undo button to undo the last move, `H` or Hint to highlight a recommended species, and `R` or Restart to restart the mission. `Esc` closes How to play or Levels (never Start, Win or Lose). Native `Enter`/`Space` activates focused buttons. Shortcuts are ignored when Ctrl/Meta/Alt is held, when typing in an editable field, and while dialogs are open; while Help or Levels is open, only `Esc` is handled.

### How do undo, hints and restart behave?

- **Undo** is available only while playing and when there is a move to undo. It restores the board's rescued grid, rescued count, beam colour, fuel, score, streak, best streak, winning bonus and stats, adds an "undo" event and increments the undo counter. It does not cost fuel (the fuel from the undone move is restored) and it clears any active hint.
- **Hint** calls the solver with the remaining fuel. If a winning line fits, it highlights the first species and announces "Hint: charge the beam to *Name* to rescue *N* aliens." If no guaranteed win fits, it announces that and suggests the greedy move instead. Hints never change the board, score or fuel, and clear on your next valid move, undo, restart or level change.
- **Restart** rebuilds the current mission fresh with full fuel and reset score/stats. Campaign boards reset to their fixed layout; procedural boards regenerate the exact same layout from the stored seed.

### Is the game accessible?

It is built to be: real buttons and landmarks, a persistent polite live region narrating every move, hint, undo and lock, modal dialogs with initial focus, Tab trapping and focus restoration, visible gold focus rings, 44px+ touch targets, and species distinguished by species name, colour name and eye count rather than colour alone. Reduced-motion preferences and `startGame(root, { animations: false })` disable decorative animation. See [ACCESSIBILITY.md](ACCESSIBILITY.md).

### Where do the icons and art come from? What about licensing?

Every visual is CSS or inline SVG written for this project. The 2019 prototype had no artwork other than the stock Create React App favicon, which was removed. `public/favicon.svg` and the PNG icons under `public/icons/` were created for the rebuild; `Aliens Go Home` uses system fonts and loads no external assets or CDNs. The original 2019 prototype by Prasanga Dhakal included **no licence file**, so no licence is asserted for that original work — verify terms with the author before redistributing it. Dependencies are MIT-licensed. Full details are in [NOTICE](../NOTICE).

### Why a pure engine, Redux and Vite?

- The pure engine in `src/game/` keeps rules, scoring, the solver, levels and storage sanitisation deterministic and directly testable, with no React or DOM dependency. Hints and optimality proofs cannot live in reducers.
- Redux Toolkit holds three plain slices (`game`, `ui`, `progress`); a thunk and the controller handle effects (persistence, announcements, focus, timers) at the edges. This keeps the Redux model the 2019 scaffold set out to learn while making it maintainable.
- Vite 6 builds a static bundle with relative URLs, supports Vitest 2 with jsdom for the 367 tests, and deploys anywhere — including GitHub Pages subpaths — with no server.

### How do I run tests, the smoke test and deployments?

```bash
npm install
npm test             # 24 files, 367 tests
npm run build        # dist/
npm run smoke        # after build; needs local Chrome/Chromium, otherwise skips
npm run dev          # http://localhost:5173
./scripts/check.sh   # tests then build
```

`npm run smoke` serves `dist/` and drives headless Chrome over the DevTools Protocol to check the start overlay, play, a hint-driven win, localStorage progress, Next Level, undo, Help/Esc, Levels, Restart, mobile overflow, manifest/icons and console/page errors. CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm test` and `npm run build` on Node 22. Deployment uses `.github/workflows/deploy.yml`: enable GitHub Pages with **Source: GitHub Actions**, then push to `master`; any static host can serve `dist/`. See [DEPLOYMENT.md](DEPLOYMENT.md) and [TESTING.md](TESTING.md).

### Why does `npm run smoke` do nothing on my machine?

It prints a skip message and exits 0 when it cannot find a compatible headless Chrome or Chromium binary. Install Chrome or Chromium (and make sure it is on a standard path or discoverable by the script), then run `npm run build` followed by `npm run smoke`.
