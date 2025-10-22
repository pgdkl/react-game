# Migration from the 2019 Scaffold

Aliens Go Home was rebuilt on top of a small 2019 Create React App prototype. This document records what the original snapshot contained, what was preserved, what was replaced and why.

## The original 2019 snapshot

The original repository (`pgdkl/react-game`, package name `aliens-go-home`) contains three commits dated 2019-03-19:

1. `Initial commit from Create React App`
2. `removed unnecessary files`
3. `Integrated redux in react`

`package.json` used Create React App tooling and declared:

- `"name": "aliens-go-home"`, `"version": "0.1.0"`, `"private": true`
- dependencies `prop-types ^15.7.2`, `react ^16.8.4`, `react-dom ^16.8.4`, `react-redux ^6.0.1`, `react-scripts 2.1.8`, `redux ^4.0.1`
- scripts `start`, `build`, `test`, `eject` all delegating to `react-scripts`
- `eslintConfig: { "extends": "react-app" }` and a default browserslist

There was no game logic, no tests, no styles beyond the CRA reset and **no licence file**.

### Files in the 2019 snapshot

| File | Contents |
| --- | --- |
| `src/index.js` | Created a Redux store manually with `createStore(reducer, window.__REDUX_DEVTOOLS_EXTENSION__ && …)`, rendered `<Provider store={store}><Game /></Provider>` into `document.getElementById('root')` via `ReactDOM.render`, and called `serviceWorker.unregister()` |
| `src/App.js` | A class component `App` rendering `<div className="App"><h1>{this.props.message}</h1></div>` with `propTypes.message` required |
| `src/containers/game.js` | `connect(mapStateToProps)(App)` reading `state.message` |
| `src/reducers/index.js` | `initialState = { message: 'Integrate React and Redux' }`; reducer returns state unchanged |
| `src/index.css` | CRA body margin/font reset and `code` font override only |
| `src/serviceWorker.js` | Unused stock CRA service worker with `unregister()` |
| `public/index.html` | Stock CRA template: `%PUBLIC_URL%` favicon, viewport, `theme-color #000000`, manifest link, title "React App", `<div id="root">` and `<noscript>` |
| `public/manifest.json` | "Create React App Sample" manifest with `favicon.ico` and white/black theme colours |
| `public/favicon.ico` | Stock Create React App favicon |
| `README.md` | Stock Create React App README with the default scripts and CRA links |
| `.gitignore` | CRA defaults ignoring `node_modules`, `build`, `coverage` and local env/log files |

The visible result was a single heading displaying the placeholder message "Integrate React and Redux" — a successful wiring of React, Redux and React Redux, but not yet a game.

## What was preserved

- **Project name and identity:** `aliens-go-home` in `package.json`.
- **React + Redux foundation:** the app is still a React application using Redux via `Provider`, now with Redux Toolkit and React Redux 9.
- **Mount point:** `#root` in `index.html` and `startGame(document.getElementById('root'))` in `src/main.jsx`.
- **Theme and author credit:** the cosmic rescue theme was developed for the rebuild, and the original 2019 prototype by Prasanga Dhakal remains credited in the footer, README and NOTICE.
- **History:** the three 2019 commits remain in the repository history; the rebuild adds new commits on top rather than rewriting the past.

## What was replaced or added

| Area | 2019 | Rebuilt version (2025) |
| --- | --- | --- |
| Build tooling | Create React App 2.1.8 (`react-scripts`) | Vite 6.4.x with `@vitejs/plugin-react`, `base: './'` |
| Test tooling | CRA's default Jest (no tests present) | Vitest 2.1.x + jsdom 25 + Testing Library + jest-dom; 24 files, 367 tests |
| React | 16.8.4 class/function components | React 18.3.x with `createRoot`, hooks and context |
| State library | Redux 4.0.1 + React Redux 6.0.1, manual `createStore` | Redux Toolkit 2.x (`configureStore`, `createSlice`) + React Redux 9.1.x |
| Store structure | One static `message` reducer | `game`, `ui` and `progress` slices, selectors and the `attemptColor` thunk |
| Prop validation | `prop-types` | Removed; documented with JSDoc and validated defensively |
| Game | None | Pure engine (`src/game/`), IDA* solver, 12 campaign levels, procedural endless levels, scoring, stars, storage helpers |
| Interface | One `<h1>` | Header, HUD, interactive board, species palette, toolbar, live region, footer and five modal overlays |
| Styling | Stock `src/index.css` reset | Token-driven CSS design system in `src/styles/` with starfield, glass panels, animations and responsive breakpoints |
| Module format | CRA/Babel defaults | `"type": "module"` with native ES modules and `.jsx` components |
| HTML / PWA | Stock CRA HTML and "Create React App Sample" manifest | Purpose-built `index.html` metadata, `public/manifest.json`, `public/favicon.svg`, PNG icons (192, 512, 180) |
| Public assets | Stock `favicon.ico` | Custom SVG favicon and generated PNG icons; stock `favicon.ico` removed |
| Automation | None | `scripts/check.sh`, `scripts/smoke.mjs`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml` |
| Formatting | None | `.editorconfig` (UTF-8, LF, 2 spaces) |
| Version | `0.1.0` | `0.2.0` (see [CHANGELOG.md](CHANGELOG.md)) |
| Documentation | Stock CRA README | This documentation set under `docs/`, a project README, CONTRIBUTING and NOTICE |

### File mapping

| 2019 path | Status in the rebuilt project | Replacement |
| --- | --- | --- |
| `src/index.js` | Removed | `src/main.jsx` calls `startGame` from `src/app.jsx` |
| `src/App.js` | Removed | `src/components/App.jsx` (root UI) plus `src/app.jsx` (bootstrap/controller) |
| `src/containers/game.js` | Removed | `src/store/selectors.js` + `useSelector` in components; no `connect()` |
| `src/reducers/index.js` | Removed | `src/store/{gameSlice,uiSlice,progressSlice}.js` + `src/store/index.js` |
| `src/index.css` | Removed | `src/styles/{tokens,base,layout,components,board,overlays,index}.css` |
| `src/serviceWorker.js` | Removed | No service worker (PWA manifest/icons only) |
| `public/index.html` | Removed (CRA template) | Root `index.html` (Vite entry with full metadata and icon links) |
| `public/manifest.json` | Replaced | New Aliens Go Home manifest with PNG icons, theme `#0b1026`, background `#070a1c` |
| `public/favicon.ico` | Removed | `public/favicon.svg`, `public/icons/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` |
| `README.md` | Replaced | Project README with quick start, rules, levels, controls, structure and docs links |
| `package.json` | Replaced | `version 0.2.0`, `type: module`, Vite/Vitest scripts and updated dependencies |
| `.gitignore` | Updated | `node_modules/`, `dist/`, `.vite/`, `coverage/`, local env/log files and editor folders |
| — | Added | `src/game/` (9 modules), `src/store/`, `src/components/` and overlays, `src/hooks/`, `src/utils/`, `src/styles/`, `tests/` (24 files), `scripts/`, `.github/workflows/`, `.editorconfig`, `docs/`, `CONTRIBUTING.md`, `NOTICE` |

## Rationale

- **A real game needs a testable core.** Putting rules, the solver, level generation and storage sanitisation in a dependency-free `src/game/` layer made every rule directly testable and kept React and Redux focused on presentation and state plumbing.
- **Create React App 2 was a dead end.** CRA 2.1.8 with React 16 and Webpack 4 could not run a modern Vitest/jsdom/RTL setup cleanly. Vite 6 gives a fast dev server, a one-command static build with relative URLs and first-class Vitest integration.
- **Redux Toolkit removed boilerplate.** `configureStore` and `createSlice` replace the hand-written store and reducer switch statements while keeping the Redux model the original prototype was built to learn. Engine logic still runs outside reducers so slices remain trivial and pure.
- **One shared move path.** Routing palette clicks, keyboard digits and controller calls through `attemptColor` keeps locks, announcements, flashes and engine transitions consistent.
- **Accessibility and visual polish were woven in, not bolted on.** Real buttons, a live region, modal focus management and a token-based design system are part of the component structure rather than an afterthought.
- **Static, low-dependency delivery.** With all visuals drawn in CSS/SVG and no external fonts or CDNs, the production bundle stays small (about 243 kB JS and 41 kB CSS before gzip) and deploys to any static host, including GitHub Pages at a subpath.

## Notes on provenance and licensing

The original 2019 repository did not include a licence. The rebuilt project does not retroactively grant one for the original work. See [NOTICE](../NOTICE) for the original credit, what was removed and created, and the MIT licences of the dependencies.
