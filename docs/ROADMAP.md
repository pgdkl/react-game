# Roadmap

This is a living list of ideas for future versions, not a schedule or a promise. The current app is a static, offline-friendly single-player game with no backend; ideas are ordered by how naturally they fit the existing pure engine and Redux architecture.

## Near-term polish

- **Daily challenge seeds** — derive a single deterministic board per calendar day from the date (for example `deriveSeed('daily', 2025, month, day)`) and surface it as a featured mission. The engine already accepts explicit seeds through `startGame({ seed, level })`, `startGame` options and `startLevel(level, { seed })`.
- **Daily streak tracking** — persist a `dailyStreak` and `lastDailyDate` alongside the existing progress record. This requires a small schema migration under a new storage key version or an additive field in `normalizeProgress`.
- **More star objectives** — allow a mission to score stars from multiple criteria (moves saved, swarm streak reached, no-undo run) instead of fuel alone. The engine's `starsForMoves` and `getStars` would generalise to a star-objective list.
- **Sound toggle with Web Audio** — short synthesized chimes for capture, swarm, win, lose and invalid input, created with the Web Audio API (no audio files). A persisted mute switch and a `sound: false` option mirroring `animations: false` would keep tests deterministic.
- **Extra themes** — a light "daybreak" palette and a high-contrast scheme built from CSS custom properties. `tokens.css` already centralises colours; a `data-theme` attribute on `.app` could switch token sets.

## Gameplay depth

- **New species and larger rosters** — extend `SPECIES` beyond six with distinct eye patterns or shapes, and allow a level's `speciesCount` to exceed the keyboard digit range (with palette-only selection or modifier keys). Engine and tests currently assume up to six species.
- **Board obstacles** — immovable asteroids or empty cells, wildcard rifts that adopt any colour, or one-way barriers. These would be new cell values handled by `initialCaptured`, `computeCapture` and the solver's component model.
- **Power-ups** — a one-use probe that reveals an extra lookahead, a fuel cell that restores one move, or a beam splitter that captures two colours in one charge. Each should be expressed as pure engine state so undo and tests stay exact.
- **More star objectives per level** — for example a "no single rescues" badge or a par-beating trophy, stored separately from the 1–3 star rating.
- **Mid-level save and resume** — persist the current engine state (board, captured grid, history, stats) per level so a reload continues the mission. Needs careful schema versioning and storage-size checks; the state is plain JSON already.
- **Level editor or shareable seeds** — a local board editor that exports a compact board string plus `moves`/`speciesCount`, or a "custom seed" field for procedural expeditions. The `createGameFromConfig` entry point already supports arbitrary boards.
- **Local leaderboards** — personal bests per level and per mode (fewest moves, highest score, longest streak) kept in `localStorage` without any server.

## Engineering and platform

- **PWA offline caching** — add a small versioned service worker (or a Vite PWA plugin) that precaches `index.html`, the hashed JS/CSS and public icons. The manifest and icons are already in place; the current app has no service worker.
- **TypeScript or JSDoc type checking** — enable `checkJs` with generated `.d.ts` types, or migrate module by module. The engine's plain-object shapes and JSDoc comments are a good starting point.
- **Internationalisation** — externalise UI strings, announcements and species colour names into message catalogues with a locale selector. Announcement templates and `format.js` helpers are the main touch points.
- **Solver improvements** — stronger lower bounds (for example colour-order relaxations), better move ordering and a worker-based search for very large boards, keeping `solveOptimal`'s rule that it never claims optimality without proof.
- **Additional tooling** — optional ESLint/Prettier config, coverage reporting in CI and a screenshot regression check alongside the existing smoke script.
- **More export targets** — a tiny Capacitor or Electron wrapper around the same `dist/` build for desktop/mobile app stores, without changing the web app.

## How ideas are evaluated

- **Does it fit the static, no-backend model?** Anything needing accounts or servers is out of scope unless it can run entirely in the browser.
- **Can the rule live in the pure engine?** New mechanics, scoring or levels should be expressible as deterministic engine functions with unit tests before any UI work starts.
- **Can it be tested in jsdom?** UI features need to be drivable through `startGame`, real buttons, keyboard events or controller methods so they fit the existing Vitest harness.
- **Does it respect accessibility and motion preferences?** New controls need accessible names, keyboard access, live-region feedback where relevant and a reduced-motion / `animations: false` path.
- **Does it keep the bundle small?** Prefer CSS, inline SVG and small local code over new runtime dependencies.

## Suggested sequencing

1. Daily seeds and local bests (small engine + storage additions, no new UI surface beyond one entry point).
2. Sound toggle and extra themes (edge-only features that reuse existing tokens and controller options).
3. Star objectives, mid-level save/resume and extra species/obstacles (engine schema work with migration tests).
4. Offline service worker, TypeScript checking and i18n (tooling and platform improvements once gameplay stabilises).
5. Level editor, power-ups and local leaderboards (larger features that build on the engine foundations above).

## Non-goals for now

- Accounts, cloud sync, analytics or any backend dependency; the game is designed to run entirely in the browser.
- External art, fonts or tracking scripts; visuals remain CSS and inline SVG.
- Timed modes that punish planning; the puzzle is deliberately turn-based and deterministic.
- Mandatory online connectivity; the app should remain playable from static files once loaded, with offline caching as a progressive enhancement.
