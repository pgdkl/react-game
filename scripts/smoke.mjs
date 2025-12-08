#!/usr/bin/env node
/**
 * Browser smoke test for the production build.
 *
 * Usage:
 *   npm run build
 *   npm run smoke
 *
 * Serves dist/ locally and drives a real headless Chrome/Chromium-based
 * browser through Aliens Go Home: start dialog, Play, board/HUD render,
 * hint-guided play to a win, saved progress, Next Level, undo, help/Esc,
 * keyboard shortcuts, level chooser, restart, PWA manifest/icons, mobile
 * overflow and console/page errors.
 *
 * Set CHROME_PATH to point at a specific browser binary. If no supported
 * browser is found the test prints a skip message and exits 0.
 */
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function findInDir(dir, names, depth = 0) {
  if (depth > 5 || !existsSync(dir)) {
    return null;
  }
  let entries;
  try {
    entries = readdirSync(dir);
  } catch (error) {
    return null;
  }
  for (const entry of entries) {
    if (names.has(entry)) {
      return join(dir, entry);
    }
  }
  for (const entry of entries) {
    const full = join(dir, entry);
    try {
      if (statSync(full).isDirectory()) {
        const found = findInDir(full, names, depth + 1);
        if (found) {
          return found;
        }
      }
    } catch (error) {
      // Ignore unreadable entries and keep looking.
    }
  }
  return null;
}

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  const caches = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(process.env.HOME || '', 'Library/Caches/ms-playwright'),
    join(process.env.HOME || '', '.cache', 'ms-playwright'),
  ].filter(Boolean);
  const names = new Set(['chrome-headless-shell', 'headless_shell', 'chrome']);
  for (const cache of caches) {
    const found = findInDir(cache, names);
    if (found) {
      return found;
    }
  }
  return null;
}

function getFreePort() {
  return new Promise((resolvePort, rejectPort) => {
    const server = net.createServer();
    server.once('error', rejectPort);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });
}

function startStaticServer(port) {
  const server = http.createServer(async (req, res) => {
    try {
      let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (pathname.endsWith('/')) {
        pathname += 'index.html';
      }
      const file = normalize(join(DIST, pathname));
      if (!file.startsWith(DIST) || !existsSync(file)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch (error) {
      res.writeHead(500);
      res.end('Server error');
    }
  });
  return new Promise((resolveServer, rejectServer) => {
    server.once('error', rejectServer);
    server.listen(port, '127.0.0.1', () => resolveServer(server));
  });
}

async function connectToBrowser(port) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = targets.find((target) => target.type === 'page');
      if (page) {
        const ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolveOpen, rejectOpen) => {
          ws.addEventListener('open', resolveOpen, { once: true });
          ws.addEventListener('error', rejectOpen, { once: true });
        });
        return ws;
      }
    } catch (error) {
      // Browser is still starting.
    }
    await sleep(150);
  }
  throw new Error('Timed out waiting for the browser debugging endpoint.');
}

async function waitFor(check, label, timeout = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      if (await check()) {
        return;
      }
    } catch (error) {
      // Page may still be updating.
    }
    await sleep(70);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function run() {
  if (!existsSync(join(DIST, 'index.html'))) {
    console.error('dist/index.html was not found. Run "npm run build" before "npm run smoke".');
    return 1;
  }
  const browserPath = findBrowser();
  if (!browserPath) {
    console.log('No Chrome/Chromium-based browser found; skipping browser smoke test.');
    return 0;
  }

  const appPort = await getFreePort();
  const debugPort = await getFreePort();
  const server = await startStaticServer(appPort);
  const profile = await mkdtemp(join(os.tmpdir(), 'aliens-go-home-smoke-'));
  const browser = spawn(browserPath, [
    `--remote-debugging-port=${debugPort}`,
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--window-size=1280,900',
    `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdio: 'ignore' });

  const pageErrors = [];
  const consoleErrors = [];
  const checks = [];
  let ws;
  try {
    ws = await connectToBrowser(debugPort);
    let nextId = 1;
    const pending = new Map();
    ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        const { resolveCall, rejectCall } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) {
          rejectCall(new Error(JSON.stringify(message.error)));
        } else {
          resolveCall(message.result);
        }
        return;
      }
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails;
        pageErrors.push(details.exception?.description || details.text || 'Unknown exception');
      }
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        consoleErrors.push(message.params.args.map((arg) => arg.value || arg.description || arg.type).join(' '));
      }
    });
    const send = (method, params = {}) => new Promise((resolveCall, rejectCall) => {
      const id = nextId++;
      pending.set(id, { resolveCall, rejectCall });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      }
      return result.result.value;
    };
    const check = (name, condition, detail = '') => {
      checks.push({ name, ok: Boolean(condition), detail });
      console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
    };
    const clickAction = (action) => evaluate(`(() => {
      const button = document.querySelector('[data-action="${action}"]');
      if (!button) return false;
      button.click();
      return true;
    })()`);
    const hasOverlay = (name) => evaluate(`Boolean(document.querySelector('[data-overlay="${name}"]'))`);
    const controller = 'document.getElementById("root").__aliensGoHome';
    const engineJson = async () => JSON.parse(await evaluate(`JSON.stringify(${controller}.getEngineState())`));
    const dispatchKey = (key) => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true })); true`);

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `http://127.0.0.1:${appPort}/` });
    await waitFor(async () => (await evaluate(`Boolean(${controller})`)), 'game controller');
    await waitFor(async () => await hasOverlay('start'), 'start overlay');
    await sleep(350);

    const startInfo = JSON.parse(await evaluate(`(() => {
      const overlay = document.querySelector('[data-overlay="start"]');
      const dialog = overlay && overlay.querySelector('[role="dialog"]');
      const active = document.activeElement;
      return JSON.stringify({
        text: overlay ? overlay.textContent : '',
        dialog: Boolean(dialog),
        modal: dialog ? dialog.getAttribute('aria-modal') : null,
        labelled: dialog ? Boolean(dialog.getAttribute('aria-labelledby')) : false,
        activeAction: active && active.getAttribute ? active.getAttribute('data-action') : null,
      });
    })()`));
    check('start overlay shows title, how-to and Play', /Aliens Go Home/.test(startInfo.text) && /Play/.test(startInfo.text) && /Charge the homing beam/.test(startInfo.text));
    check('start dialog is accessible and focuses Play', startInfo.dialog && startInfo.modal === 'true' && startInfo.labelled && startInfo.activeAction === 'play');

    check('Play button starts the game', await clickAction('play'));
    await waitFor(async () => !(await hasOverlay('start')), 'start overlay hidden');
    await sleep(160);
    const initial = await engineJson();
    check('level 1 starts with 6 fuel and a 5x5 board', initial.level === 1 && initial.movesLeft === 6 && initial.score === 0 && initial.rows === 5 && initial.cols === 5 && initial.board.length === 5 && initial.board[0].length === 5);

    const boardInfo = JSON.parse(await evaluate(`(() => {
      const cells = Array.from(document.querySelectorAll('.board .cell'));
      const first = cells[0];
      const boardEl = document.querySelector('.board');
      const species = Array.from(document.querySelectorAll('.species-button[data-species]'));
      const progress = document.querySelector('[role="progressbar"]');
      return JSON.stringify({
        cells: cells.length,
        firstAttrs: first ? { row: first.dataset.row, col: first.dataset.col, species: first.dataset.species, captured: first.dataset.captured } : null,
        label: boardEl ? boardEl.getAttribute('aria-label') : '',
        paletteCount: species.length,
        speciesButtons: species.map((b) => ({ color: b.dataset.species, label: b.getAttribute('aria-label'), preview: b.querySelector('[data-preview]')?.textContent || '' })),
        progressNow: progress ? progress.getAttribute('aria-valuenow') : null,
        progressMax: progress ? progress.getAttribute('aria-valuemax') : null,
        animations: document.querySelector('.app')?.dataset.animations || '',
        appText: document.body.textContent.includes('Level'),
      });
    })()`));
    check('board renders 25 cells with data hooks and summary', boardInfo.cells === 25 && boardInfo.firstAttrs && boardInfo.firstAttrs.row === '0' && boardInfo.firstAttrs.col === '0' && /Level 1 field, 5 by 5/.test(boardInfo.label));
    check('palette shows active species with previews', boardInfo.paletteCount === initial.speciesCount && boardInfo.speciesButtons.every((b) => /would rescue \d+ aliens?/.test(b.label) && /^\+\d+$/.test(b.preview)));
    check('progress bar and animations flag are wired', boardInfo.progressNow === String(initial.capturedCount) && boardInfo.progressMax === '25' && boardInfo.animations === 'on');

    const hudBefore = JSON.parse(await evaluate(`JSON.stringify({
      level: document.querySelector('[data-hud="level"]').textContent.trim(),
      moves: document.querySelector('[data-hud="moves"]').textContent.trim(),
      score: document.querySelector('[data-hud="score"]').textContent.trim(),
      captured: document.querySelector('[data-hud="captured"]').textContent.trim(),
    })`));
    check('HUD mirrors initial engine state', hudBefore.level === '1' && hudBefore.moves === '6' && hudBefore.score === '0' && hudBefore.captured === String(initial.capturedCount));

    // Hint-guided play to solve level 1.
    let firstMoveChecked = false;
    let hintHighlighted = false;
    let turns = 0;
    const initialCaptured = initial.capturedCount;
    for (let turn = 0; turn < 10; turn += 1) {
      const stateBefore = await engineJson();
      if (stateBefore.status !== 'playing') {
        break;
      }
      const hint = JSON.parse(await evaluate(`JSON.stringify(${controller}.showHint())`));
      if (!hint || !Number.isInteger(hint.color)) {
        break;
      }
      await sleep(90);
      const hintState = JSON.parse(await evaluate(`(() => {
        const b = document.querySelector('.species-button[data-species="${hint.color}"]');
        return JSON.stringify({ hint: b ? b.dataset.hint : null, disabled: b ? b.disabled : null });
      })()`));
      if (turn === 0) {
        hintHighlighted = hintState.hint === 'true' && hintState.disabled === false;
        check('hint highlights a reachable species button', hintHighlighted, `species=${hint.color}`);
      }
      await evaluate(`document.querySelector('.species-button[data-species="${hint.color}"]').click()`);
      await waitFor(async () => {
        const now = await engineJson();
        return now.capturedCount > stateBefore.capturedCount && now.movesLeft === stateBefore.movesLeft - 1;
      }, 'hinted move applied');
      turns += 1;
      if (!firstMoveChecked) {
        await sleep(140);
        const afterFirst = await engineJson();
        const hud = JSON.parse(await evaluate(`JSON.stringify({
          moves: document.querySelector('[data-hud="moves"]').textContent.trim(),
          score: document.querySelector('[data-hud="score"]').textContent.trim(),
          captured: document.querySelector('[data-hud="captured"]').textContent.trim(),
          status: document.querySelector('#game-status').textContent,
          hintLeft: Boolean(document.querySelector('.species-button[data-hint="true"]')),
        })`));
        check('first hinted swap rescues aliens, scores and uses fuel', afterFirst.capturedCount > initialCaptured && afterFirst.score > 0 && afterFirst.movesLeft === initial.movesLeft - 1, `score=${afterFirst.score}`);
        check('HUD, live region and hint state update after the move', Number(hud.score) === afterFirst.score && hud.moves === String(afterFirst.movesLeft) && hud.captured === String(afterFirst.capturedCount) && /Rescued/.test(hud.status) && !hud.hintLeft);
        const savedRaw = await evaluate('localStorage.getItem("aliensGoHome.progress.v1")');
        const saved = savedRaw ? JSON.parse(savedRaw) : null;
        check('best score is saved to localStorage during play', Boolean(saved) && saved.bestScore >= afterFirst.score, `best=${saved ? saved.bestScore : 'none'}`);
        firstMoveChecked = true;
      }
      await sleep(70);
    }
    await waitFor(async () => await hasOverlay('win'), 'win overlay');
    await sleep(220);
    const won = await engineJson();
    check('hint-guided play wins level 1', won.status === 'won' && won.capturedCount === won.totalAliens && won.movesLeft > 0 && turns <= 6, `turns=${turns} fuel=${won.movesLeft}`);

    const winInfo = JSON.parse(await evaluate(`(() => {
      const overlay = document.querySelector('[data-overlay="win"]');
      const active = document.activeElement;
      const stat = (name) => overlay?.querySelector('[data-stat="' + name + '"]')?.textContent.trim() || '';
      const paletteDisabled = Array.from(document.querySelectorAll('.species-button')).every((b) => b.disabled);
      const starLabel = overlay?.querySelector('.star-rating')?.getAttribute('aria-label') || '';
      const stars = overlay ? Array.from(overlay.querySelectorAll('.star-rating .star')).map((s) => s.dataset.filled) : [];
      return JSON.stringify({
        text: overlay ? overlay.textContent : '',
        dialog: Boolean(overlay?.querySelector('[role="dialog"][aria-modal="true"]')),
        score: stat('win-score'), bonus: stat('win-bonus'), best: stat('win-best'), captured: stat('win-captured'),
        activeAction: active && active.getAttribute ? active.getAttribute('data-action') : null,
        paletteDisabled, starLabel, stars,
        progress: ${controller}.getProgress(),
      });
    })()`));
    check('win modal shows result, bonus, stars and focuses Next Level', /All aliens home!/.test(winInfo.text) && winInfo.dialog && Number(winInfo.score) === won.score && Number(winInfo.bonus) === won.winningBonus && won.winningBonus > 0 && Number(winInfo.captured.split('/')[0]) === won.capturedCount && winInfo.activeAction === 'next-level' && winInfo.stars.length === 3 && /\d out of 3 stars/.test(winInfo.starLabel));
    check('win progress is recorded once and unlocks level 2', winInfo.progress.gamesWon === 1 && winInfo.progress.highestLevel === 2 && Number(winInfo.progress.starsByLevel['1']) >= 1 && winInfo.progress.bestScore === won.score && winInfo.paletteDisabled, `stars=${JSON.stringify(winInfo.progress.starsByLevel)}`);

    check('Next Level button is available', await clickAction('next-level'));
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().level === 2`)) && !(await hasOverlay('win')), 'level 2 started');
    await sleep(180);
    const level2 = await engineJson();
    check('Next Level loads level 2 fresh with 6x6 board', level2.level === 2 && level2.levelName === 'Moonbeam' && level2.movesLeft === 7 && level2.score === 0 && level2.rows === 6 && level2.cols === 6);
    const level2Dom = JSON.parse(await evaluate(`JSON.stringify({ cells: document.querySelectorAll('.board .cell').length, level: document.querySelector('[data-hud="level"]').textContent.trim(), name: document.querySelector('[data-hud="level-name"]').textContent.trim() })`));
    check('HUD and board update for level 2', level2Dom.cells === 36 && level2Dom.level === '2' && level2Dom.name === 'Moonbeam');

    // Undo via toolbar button.
    const hint2 = JSON.parse(await evaluate(`JSON.stringify(${controller}.showHint())`));
    await sleep(90);
    await evaluate(`document.querySelector('.species-button[data-species="${hint2.color}"]').click()`);
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().movesLeft === 6 && ${controller}.getEngineState().score > 0`)), 'move on level 2');
    await sleep(120);
    const undoEnabled = await evaluate(`!document.querySelector('[data-action="undo"]').disabled`);
    await clickAction('undo');
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().movesLeft === 7 && ${controller}.getEngineState().score === 0 && ${controller}.getEngineState().capturedCount === ${level2.capturedCount}`)), 'undo restore');
    await sleep(120);
    const undoInfo = JSON.parse(await evaluate(`JSON.stringify({ disabled: document.querySelector('[data-action="undo"]').disabled, status: document.querySelector('#game-status').textContent })`));
    check('Undo restores fuel, score and captured count', undoEnabled && undoInfo.disabled && /Undid/.test(undoInfo.status));

    // Help dialog + Escape close.
    await clickAction('help');
    await waitFor(async () => await hasOverlay('help'), 'help overlay');
    await sleep(140);
    const helpInfo = JSON.parse(await evaluate(`(() => {
      const overlay = document.querySelector('[data-overlay="help"]');
      const dialog = overlay?.querySelector('[role="dialog"][aria-modal="true"]');
      const active = document.activeElement;
      return JSON.stringify({
        text: overlay ? overlay.textContent : '',
        dialog: Boolean(dialog),
        activeInside: Boolean(overlay && active && overlay.contains(active)),
        paletteDisabled: Array.from(document.querySelectorAll('.species-button')).every((b) => b.disabled),
      });
    })()`));
    check('How to play dialog opens accessibly and disables play', /How to play/.test(helpInfo.text) && /Species roster/.test(helpInfo.text) && helpInfo.dialog && helpInfo.activeInside && helpInfo.paletteDisabled);
    await dispatchKey('Escape');
    await waitFor(async () => !(await hasOverlay('help')), 'help overlay closed');
    await sleep(120);
    check('Escape closes the help dialog', !(await hasOverlay('help')));

    // Keyboard shortcuts: H hint, click hinted, U undo, click hinted, R restart.
    await dispatchKey('h');
    await waitFor(async () => Boolean(await evaluate(`${controller}.getUiState().hint`)), 'keyboard hint');
    await sleep(100);
    const kbHint = JSON.parse(await evaluate(`JSON.stringify(${controller}.getUiState().hint)`));
    const kbHighlight = await evaluate(`document.querySelector('.species-button[data-species="${kbHint.color}"]')?.dataset.hint === 'true'`);
    await evaluate(`document.querySelector('.species-button[data-species="${kbHint.color}"]').click()`);
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().movesLeft === 6`)), 'keyboard hinted move');
    await sleep(110);
    await dispatchKey('u');
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().movesLeft === 7 && ${controller}.getEngineState().score === 0`)), 'keyboard undo');
    await sleep(110);
    await evaluate(`document.querySelector('.species-button[data-species="${kbHint.color}"]').click()`);
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().movesLeft === 6 && ${controller}.getEngineState().score > 0`)), 'second move before restart');
    await sleep(110);
    await dispatchKey('r');
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().movesLeft === 7 && ${controller}.getEngineState().score === 0 && ${controller}.getEngineState().capturedCount === ${level2.capturedCount}`)), 'keyboard restart');
    await sleep(110);
    check('keyboard shortcuts H, U and R drive hint, undo and restart', kbHighlight && (await evaluate(`${controller}.getEngineState().score === 0 && ${controller}.getEngineState().movesLeft === 7`)));

    // Levels dialog starts a chosen level.
    await clickAction('levels');
    await waitFor(async () => await hasOverlay('levels'), 'levels overlay');
    await sleep(140);
    const levelsInfo = JSON.parse(await evaluate(`(() => {
      const overlay = document.querySelector('[data-overlay="levels"]');
      const buttons = overlay ? Array.from(overlay.querySelectorAll('[data-level]')) : [];
      const active = document.activeElement;
      return JSON.stringify({
        count: buttons.length,
        hasLevel1: buttons.some((b) => b.dataset.level === '1'),
        hasLevel2: buttons.some((b) => b.dataset.level === '2'),
        current: buttons.filter((b) => b.getAttribute('aria-current') === 'true').map((b) => b.dataset.level),
        focusInside: Boolean(overlay && active && overlay.contains(active)),
      });
    })()`));
    check('Levels dialog lists unlocked levels with current marker', levelsInfo.count >= 2 && levelsInfo.hasLevel1 && levelsInfo.hasLevel2 && levelsInfo.current.includes('2') && levelsInfo.focusInside);
    await evaluate(`document.querySelector('[data-overlay="levels"] [data-level="1"]').click()`);
    await waitFor(async () => !(await hasOverlay('levels')) && (await evaluate(`${controller}.getEngineState().level === 1`)), 'level 1 started from chooser');
    await sleep(150);
    const backToLevel1 = await engineJson();
    check('choosing Level 1 loads the first mission', backToLevel1.level === 1 && backToLevel1.movesLeft === 6 && backToLevel1.score === 0 && backToLevel1.rows === 5);

    // Restart resets level.
    const hint3 = JSON.parse(await evaluate(`JSON.stringify(${controller}.showHint())`));
    await sleep(90);
    await evaluate(`document.querySelector('.species-button[data-species="${hint3.color}"]').click()`);
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().movesLeft === 5`)), 'move before restart');
    await sleep(100);
    check('Restart button is available', await clickAction('restart'));
    await waitFor(async () => (await evaluate(`${controller}.getEngineState().movesLeft === 6 && ${controller}.getEngineState().score === 0`)), 'restart reset');
    check('Restart resets fuel and score', true);

    // PWA assets reachable from the built site.
    const pwa = JSON.parse(await evaluate(`(async () => {
      const manifestRes = await fetch('./manifest.json');
      const manifest = await manifestRes.json();
      const iconRes = await fetch('./icons/icon-192.png');
      const favRes = await fetch('./favicon.svg');
      const touchRes = await fetch('./icons/apple-touch-icon.png');
      return JSON.stringify({
        manifestStatus: manifestRes.status,
        name: manifest.name,
        shortName: manifest.short_name,
        icons: Array.isArray(manifest.icons) ? manifest.icons.length : 0,
        iconStatus: iconRes.status,
        iconType: iconRes.headers.get('content-type') || '',
        touchStatus: touchRes.status,
        favStatus: favRes.status,
        favType: favRes.headers.get('content-type') || '',
      });
    })()`));
    check('web app manifest and icons are served', pwa.manifestStatus === 200 && /Aliens Go Home/.test(pwa.name) && pwa.icons >= 2 && pwa.iconStatus === 200 && /image\/png/.test(pwa.iconType) && pwa.touchStatus === 200 && pwa.favStatus === 200 && /svg/.test(pwa.favType));

    // Mobile layout: no horizontal overflow.
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(450);
    const mobile = JSON.parse(await evaluate(`JSON.stringify({ overflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1, innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth })`));
    check('mobile layout has no horizontal overflow', mobile.overflow, `scrollWidth=${mobile.scrollWidth} innerWidth=${mobile.innerWidth}`);

    check('no uncaught page exceptions', pageErrors.length === 0, pageErrors.join('; '));
    check('no console errors', consoleErrors.length === 0, consoleErrors.join('; '));

    const failed = checks.filter((entry) => !entry.ok);
    console.log(`\n${checks.length - failed.length}/${checks.length} browser smoke checks passed.`);
    return failed.length === 0 ? 0 : 1;
  } finally {
    try {
      ws?.close();
    } catch (error) {
      // Ignore close errors.
    }
    browser.kill('SIGKILL');
    server.close();
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  }
}

run()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error(`Browser smoke test failed: ${error.message}`);
    process.exitCode = 1;
  });
