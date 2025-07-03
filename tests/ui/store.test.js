import { describe, expect, it } from 'vitest';
import { createGame, createGameFromConfig, DEFAULT_PROGRESS } from '../../src/game/index.js';
import {
  createAppStore,
  gameReplaced,
  initialUiState,
  progressSynced,
  selectAnnouncement,
  selectControlsLocked,
  selectFlash,
  selectHint,
  selectOverlay,
  selectStarted,
} from '../../src/store/index.js';
import {
  announcementSet,
  flashCleared,
  flashSet,
  helpClosed,
  helpOpened,
  hintCleared,
  hintSet,
  levelsClosed,
  levelsOpened,
  overlayClosed,
  startedSet,
  uiResetForGame,
} from '../../src/store/uiSlice.js';
import { nextFlashNonce, attemptColor } from '../../src/store/thunks.js';

function createStartedStore(game, extra = {}) {
  return createAppStore({
    engineState: game || createGame({ level: 1 }),
    startOptions: { started: true, animations: false },
    ...extra,
  });
}

describe('createAppStore', () => {
  it('builds the three-slice state shape with sensible defaults', () => {
    const store = createAppStore();
    const state = store.getState();
    expect(Object.keys(state).sort()).toEqual(['game', 'progress', 'ui']);
    expect(state.game).toBeNull();
    expect(state.ui).toEqual(initialUiState);
    expect(state.progress).toEqual(DEFAULT_PROGRESS);
    expect(state.progress).not.toBe(DEFAULT_PROGRESS);
    expect(state.progress.starsByLevel).not.toBe(DEFAULT_PROGRESS.starsByLevel);
  });

  it('preloads engine, sanitised progress and started flag', () => {
    const game = createGame({ level: 2 });
    const store = createAppStore({
      engineState: game,
      progress: {
        bestScore: 320.8,
        highestLevel: 2,
        lastPlayedLevel: 2,
        gamesWon: 1,
        totalAliensRescued: 22,
        starsByLevel: { 1: 3, x: 2 },
      },
      startOptions: { started: true },
    });
    const state = store.getState();
    expect(state.game).toBe(game);
    expect(state.ui.started).toBe(true);
    expect(state.progress).toEqual({
      bestScore: 320,
      highestLevel: 2,
      lastPlayedLevel: 2,
      gamesWon: 1,
      totalAliensRescued: 22,
      starsByLevel: { 1: 3 },
    });
  });

  it('works without a controller or persistence (gameReplaced swaps state wholesale)', () => {
    const first = createGame({ level: 1 });
    const store = createAppStore({ engineState: first, startOptions: { started: true } });
    const second = createGame({ level: 3 });
    store.dispatch(gameReplaced(second));
    expect(store.getState().game).toBe(second);
    expect(store.getState().game.levelName).toBe('Asteroid Alley');
    expect(selectStarted(store.getState())).toBe(true);
  });
});

describe('ui and progress slices', () => {
  it('updates started, dialog flags and overlay closing', () => {
    const store = createStartedStore();
    store.dispatch(helpOpened());
    expect(store.getState().ui).toMatchObject({ helpOpen: true, levelsOpen: false });
    store.dispatch(levelsOpened());
    expect(store.getState().ui).toMatchObject({ helpOpen: false, levelsOpen: true });
    store.dispatch(helpOpened());
    store.dispatch(overlayClosed());
    expect(store.getState().ui).toMatchObject({ helpOpen: false, levelsOpen: false });
    store.dispatch(levelsOpened());
    store.dispatch(levelsClosed());
    expect(store.getState().ui.levelsOpen).toBe(false);
    store.dispatch(helpOpened());
    store.dispatch(helpClosed());
    expect(store.getState().ui.helpOpen).toBe(false);
    store.dispatch(startedSet(false));
    expect(store.getState().ui.started).toBe(false);
  });

  it('stores hints, flashes and announcements defensively', () => {
    const store = createStartedStore();
    const hint = { color: 2, solution: [2, 1], moves: 2, feasible: true, optimal: true };
    store.dispatch(hintSet(hint));
    expect(selectHint(store.getState())).toEqual(hint);
    store.dispatch(hintSet(undefined));
    expect(store.getState().ui.hint).toBeNull();
    store.dispatch(hintSet(hint));
    store.dispatch(hintCleared());
    expect(store.getState().ui.hint).toBeNull();

    store.dispatch(flashSet({ kind: 'invalid', reason: 'no-capture', nonce: 4 }));
    expect(selectFlash(store.getState())).toEqual({ kind: 'invalid', reason: 'no-capture', nonce: 4 });
    store.dispatch(flashCleared());
    expect(store.getState().ui.flash).toBeNull();

    store.dispatch(announcementSet('Hello crew'));
    expect(selectAnnouncement(store.getState())).toBe('Hello crew');
    store.dispatch(announcementSet(42));
    expect(store.getState().ui.announcement).toBe('');
  });

  it('uiResetForGame clears transient UI and sets started', () => {
    const store = createStartedStore();
    store.dispatch(helpOpened());
    store.dispatch(hintSet({ color: 1 }));
    store.dispatch(flashSet({ kind: 'capture' }));
    store.dispatch(announcementSet('Old news'));
    store.dispatch(uiResetForGame());
    expect(store.getState().ui).toEqual({ ...initialUiState, started: true });
    store.dispatch(uiResetForGame({ started: false }));
    expect(store.getState().ui.started).toBe(false);
    expect(store.getState().ui.helpOpen).toBe(false);
  });

  it('progressSynced normalises incoming records', () => {
    const store = createStartedStore();
    store.dispatch(progressSynced({
      bestScore: 'nope',
      highestLevel: 4.9,
      lastPlayedLevel: -2,
      gamesWon: 3.7,
      totalAliensRescued: 12,
      starsByLevel: { 1: 4, 2: 2, '03': 2, 4: 1.5 },
      extra: true,
    }));
    expect(store.getState().progress).toEqual({
      bestScore: 0,
      highestLevel: 4,
      lastPlayedLevel: 1,
      gamesWon: 3,
      totalAliensRescued: 12,
      starsByLevel: { 2: 2 },
    });
  });
});

describe('selectors', () => {
  const baseUi = { ...initialUiState, started: true };

  it('computes overlay priority across all slices', () => {
    const playing = { status: 'playing' };
    expect(selectOverlay({ ui: { ...initialUiState, helpOpen: true }, game: { status: 'won' } })).toBe('start');
    expect(selectOverlay({ ui: { ...baseUi, helpOpen: true, levelsOpen: true }, game: { status: 'lost' } })).toBe('help');
    expect(selectOverlay({ ui: { ...baseUi, levelsOpen: true }, game: { status: 'won' } })).toBe('levels');
    expect(selectOverlay({ ui: baseUi, game: { status: 'won' } })).toBe('win');
    expect(selectOverlay({ ui: baseUi, game: { status: 'lost' } })).toBe('lose');
    expect(selectOverlay({ ui: baseUi, game: playing })).toBeNull();
    expect(selectOverlay({ ui: { ...baseUi, started: false }, game: playing })).toBe('start');
    expect(selectOverlay({ ui: baseUi, game: null })).toBeNull();
  });

  it('locks controls before start, under overlays and when the mission ends', () => {
    expect(selectControlsLocked({ ui: initialUiState, game: { status: 'playing' } })).toBe(true);
    expect(selectControlsLocked({ ui: baseUi, game: { status: 'playing' } })).toBe(false);
    expect(selectControlsLocked({ ui: { ...baseUi, helpOpen: true }, game: { status: 'playing' } })).toBe(true);
    expect(selectControlsLocked({ ui: baseUi, game: { status: 'won' } })).toBe(true);
    expect(selectControlsLocked({ ui: baseUi, game: null })).toBe(true);
  });
});

describe('attemptColor thunk', () => {
  it('applies a valid move, clears hints, flashes the capture and announces the result', () => {
    const store = createStartedStore();
    store.dispatch(hintSet({ color: 2, solution: [2, 1, 0], moves: 3, feasible: true, optimal: true }));
    const result = store.dispatch(attemptColor(1));
    expect(result).toEqual({ moved: true });
    const state = store.getState();
    expect(state.game.capturedCount).toBe(7);
    expect(state.game.score).toBe(110);
    expect(state.game.movesLeft).toBe(5);
    expect(state.game.streak).toBe(1);
    expect(state.game.beamColor).toBe(1);
    expect(state.ui.hint).toBeNull();
    expect(state.ui.flash).toMatchObject({
      kind: 'capture',
      species: 1,
      count: 4,
      points: 110,
      streak: 1,
    });
    expect(typeof state.ui.flash.nonce).toBe('number');
    expect(state.ui.announcement).toBe(
      'Rescued 4 Blips for 110 points. Fuel 5 left. Score 110.',
    );
  });

  it('clears a hint only when a move succeeds', () => {
    const store = createStartedStore();
    const hint = { color: 2, solution: [2, 1, 0], moves: 3, feasible: true, optimal: true };
    store.dispatch(hintSet(hint));
    const rejected = store.dispatch(attemptColor(0));
    expect(rejected).toEqual({ moved: false, reason: 'same-color' });
    expect(store.getState().ui.hint).toEqual(hint);
    const firstGame = store.getState().game;

    const moved = store.dispatch(attemptColor(2));
    expect(moved).toEqual({ moved: true });
    expect(store.getState().ui.hint).toBeNull();
    expect(store.getState().game).not.toBe(firstGame);
    expect(store.getState().ui.flash.kind).toBe('capture');
  });

  it('rejects same-colour, no-capture and invalid colours with flashes and messages', () => {
    const store = createStartedStore();
    const game = store.getState().game;
    const same = store.dispatch(attemptColor(0));
    expect(same).toEqual({ moved: false, reason: 'same-color' });
    expect(store.getState().game).toBe(game);
    expect(store.getState().ui.announcement).toBe('The beam is already Zog.');
    expect(store.getState().ui.flash).toMatchObject({ kind: 'invalid', reason: 'same-color', species: 0 });
    const nonceA = store.getState().ui.flash.nonce;

    const lockedCore = createGameFromConfig(
      { board: ['011', '121', '111'], moves: 4, speciesCount: 3, name: 'Locked Core' },
      { level: 1 },
    );
    const trappedStore = createStartedStore(lockedCore);
    const noCapture = trappedStore.dispatch(attemptColor(2));
    expect(noCapture).toEqual({ moved: false, reason: 'no-capture' });
    expect(trappedStore.getState().ui.announcement).toBe("Zap can't reach the homing field yet.");
    expect(trappedStore.getState().ui.flash).toMatchObject({ kind: 'invalid', reason: 'no-capture', species: 2 });
    expect(trappedStore.getState().game).toBe(lockedCore);

    const invalid = store.dispatch(attemptColor(9));
    expect(invalid).toEqual({ moved: false, reason: 'invalid-color' });
    expect(store.getState().ui.announcement).toBe("That beam can't be charged right now.");
    const flashB = store.getState().ui.flash;
    expect(flashB).toMatchObject({ kind: 'invalid', reason: 'invalid-color', species: null });
    expect(flashB.nonce).toBeGreaterThan(nonceA);
    expect(store.getState().game).toBe(game);
  });

  it('locks moves before start, under dialogs, when finished and without a game', () => {
    const notStarted = createAppStore({
      engineState: createGame({ level: 1 }),
      startOptions: { started: false },
    });
    expect(notStarted.dispatch(attemptColor(1))).toEqual({ moved: false, reason: 'locked' });
    expect(notStarted.getState().ui.announcement).toBe('Moves are locked right now.');
    expect(notStarted.getState().ui.flash).toMatchObject({ kind: 'invalid', reason: 'locked' });
    expect(notStarted.getState().game.capturedCount).toBe(3);

    const helpStore = createStartedStore();
    helpStore.dispatch(helpOpened());
    expect(helpStore.dispatch(attemptColor(1))).toEqual({ moved: false, reason: 'locked' });
    expect(helpStore.getState().game.capturedCount).toBe(3);

    const wonStore = createStartedStore(createGameFromConfig({ board: ['01', '11'], moves: 2, speciesCount: 2 }, { level: 1 }));
    expect(wonStore.dispatch(attemptColor(1))).toEqual({ moved: true });
    expect(wonStore.getState().game.status).toBe('won');
    expect(wonStore.dispatch(attemptColor(0))).toEqual({ moved: false, reason: 'not-playing' });
    expect(wonStore.getState().ui.announcement).toBe('Moves are locked right now.');

    const empty = createAppStore();
    expect(empty.dispatch(attemptColor(1))).toEqual({ moved: false, reason: 'not-playing' });
    expect(empty.getState().ui.announcement).toBe('Moves are locked right now.');
  });

  it('increments flash nonces monotonically', () => {
    const a = nextFlashNonce();
    const b = nextFlashNonce();
    expect(Number.isInteger(a)).toBe(true);
    expect(b).toBeGreaterThan(a);
  });
});
