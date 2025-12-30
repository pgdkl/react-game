# Changelog

All notable changes to Aliens Go Home are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning for its `0.x` releases.

## [Unreleased]

### Added

- No unreleased changes yet. Planned ideas are tracked in [ROADMAP.md](ROADMAP.md).

## [0.2.0] - 2025

The 2019 Create React App + Redux learning scaffold was rebuilt into a complete, tested colour-flow puzzle game.

### Added — game engine (`src/game/`)

- Pure, immutable, dependency-free engine modules: `constants`, `random`, `board`, `scoring`, `solver`, `levels`, `engine`, `storage` and an `index` barrel.
- Deterministic uint32 linear congruential generator, FNV-1a seed normalisation, avalanched `deriveSeed` and seeded `randomInt` helpers.
- Board parsing, orthogonal connected-component starting territory and flood-fill capture (`parseBoard`, `initialCaptured`, `computeCapture`, `countCaptured`, `cloneGrid`).
- Scoring rules: 10 points per alien, +5 per extra alien in a move, swarm streak multiplier up to ×5, 25-point fuel bonus per unused move, and 35% / 15% star thresholds.
- IDA* optimal solver over a monochromatic component graph with an admissible colour-count lower bound, node budgets and greedy fallback; `solveOptimal`, `greedySolution` and `findHintForPosition`.
- 12 hand-built campaign levels (First Contact through Homebound, 5×5 to 10×10, 3 to 6 species) with solver-proven `par` values, plus endless deterministic procedural levels from level 13 using wave-growth generation, a guaranteed planned route and seeded naming.
- Engine API for creating games, choosing colours, previewing moves, undoing with full snapshots, restarting, advancing levels and computing hints (`createGame`, `createGameFromConfig`, `chooseColor`, `applyColor`, `previewMove`, `undoMove`, `restartLevel`, `nextLevel`, `getHint`, `getStars`).
- Progress storage under `aliensGoHome.progress.v1`: safe storage wrapper, normalisation/sanitisation, load/save, `recordBestScore`, `recordResult`, `resetProgress` and defensive handling of corrupt or throwing storage.

### Added — React and Redux application

- `startGame(root, options)` bootstrap and controller stored at `root.__aliensGoHome` with `storage`, `seed`, `level`, `gameState` and `animations` options; methods cover start, level selection, restart, next level, undo, colour selection, hints, dialogs and destroy.
- Redux Toolkit store with `game`, `ui` and `progress` slices, selectors and the `attemptColor` thunk handling move locking, flashes, announcements and hint clearing.
- Exactly-once result persistence subscriber: live best-score saving during play, single `recordResult` call per finished mission guarded by `pendingRecord`.
- React 18 components: `App`, `Header`, `Hud`, `Board`, `Alien`, `SpeciesPalette`, `Toolbar`, `StatusLine`, `Footer`, `StarRating`, `Modal`, `Overlays`, five overlay dialogs (Start, Help, Levels, Win, Lose), `GameContext` and inline SVG icon components.
- Hooks for global keyboard shortcuts and capture, invalid-flash and score-bump animations, with cleanup and an `animations: false` opt-out.
- Pure UI utilities for overlay priority, keyboard resolution, focus trapping/restoration, formatting and species style variables.
- Accessible patterns throughout: real buttons, live-region narration (`#game-status`), modal focus management, species identified by name, colour name and eye count, visible focus rings, 44px+ touch targets, reduced-motion support and keyboard shortcuts (1–6, U, H, R, Esc).
- Complete visual design system: token stylesheet (colours, typography, spacing, radii, shadows, motion, z-index, species palette) plus base, layout, component, board and overlay stylesheets; cosmic starfield, glass panels, animated capture domes and responsive layouts from 360px phones to desktops.
- Custom PWA assets: `public/favicon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/apple-touch-icon.png`, updated `public/manifest.json` and root `index.html` metadata (description, Open Graph/Twitter, mobile web-app, icons, manifest).

### Added — tooling, tests, CI and docs

- Vite 6 build tooling with `base: './'`, `@vitejs/plugin-react`, and Vitest 2 configured for jsdom with `tests/setup.js` (jest-dom, Testing Library cleanup, polyfills).
- 24 test files and 367 passing tests: 12 engine suites with 252 tests and 12 UI suites with 115 tests, run in about five seconds.
- Test harness `tests/ui/helpers.jsx` with in-memory/throwing storage, mounted-controller cleanup and custom near-win/near-loss positions.
- Scripts: `dev`, `build`, `preview`, `test`, `test:watch`, `smoke` (`scripts/smoke.mjs`, headless Chrome via DevTools Protocol with graceful skip) and `check` (`scripts/check.sh`, tests then build).
- `.editorconfig` (UTF-8, LF, 2-space indentation), updated `.gitignore`, and `package.json` at version `0.2.0` with ES modules.
- GitHub Actions workflows: `.github/workflows/ci.yml` (Node 22, `npm ci`, `npm test`, `npm run build`) and `.github/workflows/deploy.yml` (GitHub Pages artifact build and deploy).
- Documentation set: `README.md`, `CONTRIBUTING.md`, `NOTICE` and the files under `docs/`.

### Changed

- Replaced Create React App 2.1.8, React 16.8.4, React Redux 6.0.1 and Redux 4.0.1 with Vite 6, React 18.3, Redux Toolkit 2.5 and React Redux 9.1.
- Replaced the single `message` reducer and class-component display with the three-slice Redux store, thunk move flow and component tree.
- Replaced the stock Create React App HTML, manifest and README with project-specific versions.
- Expanded `package.json` scripts and converted the package to `"type": "module"` with a project description.

### Fixed

- `attemptColor` now replaces the game state with a single `gameReplaced(next)` dispatch per valid move instead of dispatching the same state twice before clearing hints and posting feedback.

### Removed

- Legacy CRA scaffold source files: `src/index.js`, `src/App.js`, `src/containers/game.js`, `src/reducers/index.js`, `src/index.css` and the unused `src/serviceWorker.js`.
- Legacy `public/index.html`, stock "Create React App Sample" `public/manifest.json`, stock `public/favicon.ico`, and the boilerplate CRA README content.

### Notes

- The original 2019 repository included no licence file; this release does not add or imply a licence for that original work. See [NOTICE](../NOTICE).
- No external fonts, images, icon packs, analytics or CDNs are loaded.

## [0.1.0] - 2019

### Added

- Initial Create React App 2.1.8 scaffold for the `aliens-go-home` project using React 16.8.4.
- Redux 4.0.1 and React Redux 6.0.1 integration: manual `createStore`, `Provider`, `connect`, a static `message` reducer and an `App` class component displaying the placeholder text "Integrate React and Redux".
- Stock CRA `serviceWorker.unregister()`, stock `src/index.css`, `public/index.html`, "Create React App Sample" manifest and stock favicon.

### Notes

- No game rules, levels, tests or licence file were present in this release.
