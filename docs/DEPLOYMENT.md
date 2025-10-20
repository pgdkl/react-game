# Deployment

Aliens Go Home is a static single-page app. `npm run build` produces a self-contained `dist/` folder with relative asset URLs, so it can be hosted at a domain root, a project subpath (such as GitHub Pages) or any static file server. There is no backend, database, API, router or environment variable.

## Building

```bash
npm ci
npm run build
npm run preview   # local check of the production bundle
```

Vite is configured with `base: './'` in `vite.config.js`, so every script, stylesheet and public asset reference is relative. The build does not require any secrets or `.env` files.

Typical production output (hashed file names vary between builds):

| File | Raw size | Gzip size |
| --- | ---: | ---: |
| `dist/assets/index-*.js` | ≈243 kB | ≈78 kB |
| `dist/assets/index-*.css` | ≈41 kB | ≈9 kB |

That covers React 18, React DOM, React Redux, Redux Toolkit, the game engine, all components, the solver and every stylesheet in a single JS chunk and a single CSS file. No code splitting is needed for a bundle this size.

`dist/` also receives the Vite-generated `index.html` and copies of everything in `public/`:

| Public file | Final URL | Purpose |
| --- | --- | --- |
| `public/favicon.svg` | `./favicon.svg` | Custom green alien-face SVG favicon |
| `public/icons/icon-192.png` | `./icons/icon-192.png` | 192×192 PNG icon referenced by the manifest |
| `public/icons/icon-512.png` | `./icons/icon-512.png` | 512×512 PNG icon referenced by the manifest |
| `public/icons/apple-touch-icon.png` | `./icons/apple-touch-icon.png` | 180×180 Apple touch icon referenced from `index.html` |
| `public/manifest.json` | `./manifest.json` | Web app manifest |

The final root `index.html` includes the title "Aliens Go Home", the theme colour `#0b1026`, the description meta, Open Graph and Twitter card metadata, mobile web-app meta tags, the Apple touch icon link, the web manifest link and the SVG favicon. The legacy stock Create React App `public/favicon.ico` is not part of the project.

### Manifest

`public/manifest.json` contains:

- `short_name`: `"Aliens Go Home"`
- `name`: `"Aliens Go Home — React + Redux Puzzle"`
- `description`: `"Guide the mothership's homing beam across the galaxy and bring every stranded alien safely aboard."`
- `icons`: `icons/icon-192.png` (192×192) and `icons/icon-512.png` (512×512), both PNG with purpose `any maskable`
- `start_url`: `"./index.html"`
- `scope`: `"./"`
- `display`: `"standalone"`
- `orientation`: `"portrait"`
- `theme_color`: `"#0b1026"`
- `background_color`: `"#070a1c"`

## GitHub Pages

The repository ships `.github/workflows/deploy.yml`, which builds and deploys `dist/` with GitHub's official Pages actions.

**One-time setup:** in the repository settings, open **Pages → Build and deployment** and set **Source** to **GitHub Actions**. No `gh-pages` branch is needed.

Workflow behaviour:

- **Triggers:** pushes to `master` and manual `workflow_dispatch`.
- **Permissions:** `contents: read`, `pages: write`, `id-token: write`.
- **Concurrency:** group `pages`, `cancel-in-progress: true`, so only the latest deployment runs.
- **`build` job** (`ubuntu-latest`): `actions/checkout@v4`; `actions/setup-node@v4` with Node 22 and npm cache; `npm ci`; `npm run build`; then `actions/upload-pages-artifact@v3` with `path: dist`.
- **`deploy` job** (`needs: build`, environment `github-pages` with the deployment page URL): `actions/deploy-pages@v4`.

Because `base: './'` is relative, the same build works at `https://<user>.github.io/<repo>/` without configuration changes. All app state is client-side; progress is stored per origin in `localStorage`.

## Other static hosts

Any host that serves static files works with the same `dist/` folder:

- **Netlify / Cloudflare Pages / Vercel:** publish directory `dist`, build command `npm run build`, install command `npm ci`. No redirect rules are required because the app has no client-side router — only `index.html` is served for `/`.
- **nginx / Apache / S3 + CloudFront / object storage:** upload the contents of `dist/` (not the folder itself). Ensure `.js` is served as `text/javascript` (or `application/javascript`), `.css` as `text/css`, `.svg` as `image/svg+xml` and `.json` as `application/json`. Set long cache lifetimes for `assets/*` (hashed names) and a short or no-cache lifetime for `index.html` and `manifest.json`.
- **Subpath hosting:** deploy `dist/` under any directory prefix. Relative URLs resolve against the page URL; `start_url` and `scope` in the manifest are also relative (`./`).

No server-side rendering, API proxies or rewrite rules are needed. The only browser APIs used are standard DOM, `localStorage` (wrapped defensively so blocked storage does not break play) and Web Animations (optional, guarded).

## Local production preview

```bash
npm run build
npm run preview     # Vite preview server for dist/
npm run smoke       # optional headless-browser smoke test against dist/
```

`npm run smoke` serves `dist/`, opens the built app in a locally installed headless Chrome/Chromium over the DevTools Protocol and verifies start, play, win, persistence, Next Level, undo, Help/Escape, Levels, Restart, a mobile viewport without horizontal overflow, manifest/icons and the absence of page/console errors. When no compatible browser is found the script skips with exit code 0. Run `npm run build` first.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `master` and pull requests on `ubuntu-latest`: `actions/checkout@v4`, `actions/setup-node@v4` (Node 22, npm cache), `npm ci`, `npm test` and `npm run build`. A failed test or build blocks the workflow; deployment is handled separately by `deploy.yml`.

## PWA install and caching notes

- The manifest and icons make the site installable in browsers that support Add to Home Screen / Install App. Installed windows open standalone with the cosmic theme colours.
- There is **no service worker** in the current version. Offline caching is not enabled; the legacy Create React App `serviceWorker.js` was removed during the rebuild. Once loaded, the game logic is entirely local, but a cold load needs network access to fetch `index.html` and the hashed assets.
- Progress lives in `localStorage` under `aliensGoHome.progress.v1`, scoped to the origin where the app is hosted. Moving between hosts or clearing site data resets visible progress (the engine's `resetProgress(storage)` and `loadProgress` handle missing or corrupt data gracefully).
- Hashed files under `assets/` can be cached aggressively; `index.html`, `manifest.json` and the favicon/icons should be revalidated so new deployments and manifest tweaks are picked up.
- When deploying a new version, upload the whole new `dist/` atomically. Old hashed assets can be pruned once no cached `index.html` references them.
