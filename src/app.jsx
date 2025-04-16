/**
 * Bootstrap and app controller for Aliens Go Home.
 *
 * `startGame(root, options)` loads persisted progress, creates (or
 * adopts) the initial engine state, builds the Redux store, mounts the
 * React 18 app inside a react-redux Provider and exposes a controller
 * on `root.__aliensGoHome` for programmatic play, tests and smoke runs.
 *
 * Persistence, timers and DOM listeners all live inside this closure so
 * the Redux store itself stays pure and unit-testable.
 */

import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './components/App.jsx';
import {
  SPECIES,
  createGame,
  getHint,
  getStars,
  loadProgress,
  nextLevel as engineNextLevel,
  normalizeLevel,
  previewMove,
  recordBestScore,
  recordResult,
  restartLevel as engineRestartLevel,
  undoMove,
} from './game/index.js';
import { createAppStore } from './store/index.js';
import { gameReplaced } from './store/gameSlice.js';
import { progressSynced } from './store/progressSlice.js';
import {
  announcementSet,
  flashSet,
  helpOpened,
  hintCleared,
  hintSet,
  levelsOpened,
  overlayClosed,
  startedSet,
  uiResetForGame,
} from './store/uiSlice.js';
import { selectOverlay } from './store/selectors.js';
import { attemptColor, nextFlashNonce } from './store/thunks.js';
import { missionIntroMessage } from './utils/format.js';
import { computeOverlay } from './utils/overlay.js';
import './styles/index.css';

/**
 * Reads the browser's localStorage defensively.
 *
 * @returns {Storage | undefined} Local storage when accessible.
 */
function resolveDefaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * Performs a shallow validation of a caller-provided engine state.
 *
 * @param {unknown} gameState Candidate engine state.
 * @returns {object} The validated state.
 * @throws {TypeError} When required fields are missing.
 */
function validateGameState(gameState) {
  if (!gameState || typeof gameState !== 'object') {
    throw new TypeError('startGame: options.gameState must be an engine state object');
  }
  if (!Array.isArray(gameState.board) || gameState.board.length === 0) {
    throw new TypeError('startGame: options.gameState must include a non-empty board array');
  }
  if (!Array.isArray(gameState.captured) || gameState.captured.length === 0) {
    throw new TypeError('startGame: options.gameState must include a non-empty captured array');
  }
  if (
    typeof gameState.status !== 'string'
    || typeof gameState.level !== 'number'
    || typeof gameState.score !== 'number'
    || typeof gameState.movesLeft !== 'number'
    || !Array.isArray(gameState.history)
  ) {
    throw new TypeError('startGame: options.gameState must be a complete engine state');
  }
  return gameState;
}

/**
 * Checks whether two progress records contain identical values.
 *
 * @param {object | null | undefined} a First progress record.
 * @param {object | null | undefined} b Second progress record.
 * @returns {boolean} True when every tracked field matches.
 */
function sameProgress(a, b) {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  if (
    a.bestScore !== b.bestScore
    || a.highestLevel !== b.highestLevel
    || a.lastPlayedLevel !== b.lastPlayedLevel
    || a.gamesWon !== b.gamesWon
    || a.totalAliensRescued !== b.totalAliensRescued
  ) {
    return false;
  }
  const aStars = a.starsByLevel || {};
  const bStars = b.starsByLevel || {};
  const aKeys = Object.keys(aStars);
  const bKeys = Object.keys(bStars);
  if (aKeys.length !== bKeys.length) {
    return false;
  }
  return aKeys.every((key) => aStars[key] === bStars[key]);
}

/**
 * Starts the Aliens Go Home interface inside a DOM root.
 *
 * @param {Element} root Container element (must support `appendChild`).
 * @param {{
 *   storage?: object | null,
 *   seed?: number | string,
 *   level?: number,
 *   gameState?: object,
 *   animations?: boolean
 * }} [options] Start options.
 * @returns {object} The app controller (also stored at `root.__aliensGoHome`).
 * @throws {TypeError} When the root or an explicitly supplied gameState is invalid.
 */
export function startGame(root, options = {}) {
  if (!root || typeof root.appendChild !== 'function') {
    throw new TypeError('startGame(root): root must be a DOM element');
  }
  const opts = options && typeof options === 'object' ? options : {};
  const storage = opts.storage !== undefined ? opts.storage : resolveDefaultStorage();
  const animations = opts.animations !== false;
  const progress = loadProgress(storage);

  let engineState;
  let started;
  if (opts.gameState !== undefined && opts.gameState !== null) {
    engineState = validateGameState(opts.gameState);
    started = true;
  } else {
    const initialLevel = normalizeLevel(opts.level ?? progress.highestLevel);
    engineState = createGame({ level: initialLevel, seed: opts.seed });
    started = false;
  }

  const store = createAppStore({
    engineState,
    progress,
    startOptions: { started, animations },
  });

  let destroyed = false;
  let reactRoot = null;
  let unsubscribe = null;
  let pendingRecord = true;
  let lastBestSaved = progress.bestScore;
  let syncing = false;

  function getEngineState() {
    return store.getState().game;
  }

  function getProgress() {
    return store.getState().progress;
  }

  function getUiState() {
    const state = store.getState();
    const ui = state.ui;
    const engineStatus = state.game ? state.game.status : null;
    return {
      ...ui,
      started: ui.started,
      overlay: computeOverlay(ui, engineStatus),
      progress: state.progress,
      animations,
      engineStatus,
    };
  }

  function announce(message) {
    store.dispatch(announcementSet(message));
  }

  /**
   * Keeps persisted progress in sync with the store.
   *
   * - Any score above the stored best is saved live through
   *   `recordBestScore` without re-saving the same value.
   * - A finished mission is recorded exactly once per fresh game via
   *   `recordResult`, guarded by `pendingRecord`.
   */
  function syncPersistence() {
    if (syncing || destroyed) {
      return;
    }
    syncing = true;
    try {
      const state = store.getState();
      const engine = state.game;
      if (!engine) {
        return;
      }
      if (
        Number.isFinite(engine.score)
        && engine.score > state.progress.bestScore
        && engine.score > lastBestSaved
      ) {
        lastBestSaved = engine.score;
        const updatedBest = recordBestScore(storage, engine.score);
        if (!sameProgress(updatedBest, store.getState().progress)) {
          store.dispatch(progressSynced(updatedBest));
        }
      }
      if (pendingRecord && (engine.status === 'won' || engine.status === 'lost')) {
        pendingRecord = false;
        const saved = recordResult(storage, {
          level: engine.level,
          score: engine.score,
          won: engine.status === 'won',
          stars: getStars(engine),
          aliensRescued: engine.stats && Number.isFinite(engine.stats.aliens) ? engine.stats.aliens : 0,
        });
        lastBestSaved = Math.max(lastBestSaved, saved.bestScore);
        if (!sameProgress(saved, store.getState().progress)) {
          store.dispatch(progressSynced(saved));
        }
      }
    } finally {
      syncing = false;
    }
  }

  function start() {
    if (destroyed) {
      return getEngineState();
    }
    if (!store.getState().ui.started) {
      store.dispatch(startedSet(true));
    }
    store.dispatch(hintCleared());
    store.dispatch(announcementSet(missionIntroMessage(getEngineState())));
    return getEngineState();
  }

  function startLevel(level, levelOptions = {}) {
    if (destroyed) {
      return getEngineState();
    }
    const levelOpts = levelOptions && typeof levelOptions === 'object' ? levelOptions : {};
    const next = createGame({ level: normalizeLevel(level), seed: levelOpts.seed });
    pendingRecord = true;
    store.dispatch(gameReplaced(next));
    store.dispatch(uiResetForGame({ started: true }));
    announce(missionIntroMessage(next));
    return getEngineState();
  }

  function restartLevel() {
    if (destroyed) {
      return getEngineState();
    }
    const next = engineRestartLevel(getEngineState());
    pendingRecord = true;
    store.dispatch(gameReplaced(next));
    store.dispatch(uiResetForGame({ started: true }));
    announce(missionIntroMessage(next));
    return getEngineState();
  }

  function nextLevel() {
    if (destroyed) {
      return getEngineState();
    }
    const next = engineNextLevel(getEngineState());
    pendingRecord = true;
    store.dispatch(gameReplaced(next));
    store.dispatch(uiResetForGame({ started: true }));
    announce(missionIntroMessage(next));
    return getEngineState();
  }

  function flashInvalid(reason, message, species = null) {
    store.dispatch(flashSet({
      kind: 'invalid',
      species,
      reason,
      nonce: nextFlashNonce(),
    }));
    announce(message);
  }

  function undo() {
    if (destroyed) {
      return { undone: false, reason: 'destroyed' };
    }
    const state = store.getState();
    const game = state.game;
    const overlay = selectOverlay(state);
    if (!game || !state.ui.started || overlay !== null || game.status !== 'playing') {
      const reason = !game || game.status !== 'playing' ? 'not-playing' : 'locked';
      flashInvalid(reason, 'Moves are locked right now.');
      return { undone: false, reason };
    }
    const result = undoMove(game);
    if (!result.undone) {
      const reason = result.reason || 'no-history';
      if (reason === 'not-playing') {
        flashInvalid(reason, 'Moves are locked right now.');
      } else {
        flashInvalid(reason, 'Nothing to undo yet.');
      }
      return { undone: false, reason };
    }
    const next = result.state;
    store.dispatch(gameReplaced(next));
    store.dispatch(hintCleared());
    store.dispatch(flashSet({ kind: 'undo', nonce: nextFlashNonce() }));
    announce(`Undid the last move. Fuel ${next.movesLeft} left. Score ${next.score}.`);
    return { undone: true };
  }

  function selectColor(color) {
    if (destroyed) {
      return { moved: false, reason: 'destroyed' };
    }
    const result = store.dispatch(attemptColor(color));
    return result && typeof result === 'object' ? result : { moved: false };
  }

  function showHint() {
    if (destroyed) {
      return null;
    }
    const state = store.getState();
    const game = state.game;
    const overlay = selectOverlay(state);
    if (!game || !state.ui.started || overlay !== null || game.status !== 'playing') {
      return null;
    }
    const hint = getHint(game);
    if (!hint || !Number.isInteger(hint.color) || hint.color < 0 || hint.color >= game.speciesCount) {
      announce('No hint available right now.');
      return null;
    }
    const preview = previewMove(game, hint.color);
    const count = preview.count;
    const species = SPECIES[hint.color] || SPECIES[0];
    const message = hint.feasible
      ? `Hint: charge the beam to ${species.name} to rescue ${count} aliens.`
      : `No guaranteed win with ${game.movesLeft} fuel left. Try ${species.name} to rescue ${count} aliens.`;
    store.dispatch(hintSet(hint));
    announce(message);
    return hint;
  }

  function canOpenDialog() {
    const state = store.getState();
    return Boolean(state.game)
      && state.ui.started
      && selectOverlay(state) === null
      && state.game.status === 'playing';
  }

  function openHelp() {
    if (destroyed || !canOpenDialog()) {
      return false;
    }
    store.dispatch(helpOpened());
    return true;
  }

  function openLevels() {
    if (destroyed || !canOpenDialog()) {
      return false;
    }
    store.dispatch(levelsOpened());
    return true;
  }

  function closeOverlay() {
    if (destroyed) {
      return false;
    }
    const ui = store.getState().ui;
    if (!ui.helpOpen && !ui.levelsOpen) {
      return false;
    }
    store.dispatch(overlayClosed());
    return true;
  }

  function destroy() {
    if (destroyed) {
      return;
    }
    destroyed = true;
    if (typeof unsubscribe === 'function') {
      try {
        unsubscribe();
      } catch {
        // Subscriptions may already be torn down with the store.
      }
      unsubscribe = null;
    }
    if (reactRoot) {
      try {
        reactRoot.unmount();
      } catch {
        // The root may already be detached by a test harness.
      }
      reactRoot = null;
    }
    try {
      if (root.__aliensGoHome === controller) {
        delete root.__aliensGoHome;
      }
    } catch {
      root.__aliensGoHome = undefined;
    }
    try {
      root.textContent = '';
    } catch {
      // Ignore containers that refuse content replacement.
    }
  }

  const controller = {
    store,
    getEngineState,
    getProgress,
    getUiState,
    start,
    startLevel,
    restartLevel,
    nextLevel,
    undo,
    selectColor,
    showHint,
    openHelp,
    openLevels,
    closeOverlay,
    destroy,
  };

  unsubscribe = store.subscribe(syncPersistence);
  syncPersistence();

  root.textContent = '';
  reactRoot = createRoot(root);
  reactRoot.render(
    <Provider store={store}>
      <App controller={controller} animations={animations} />
    </Provider>,
  );
  root.__aliensGoHome = controller;
  return controller;
}

export default startGame;
