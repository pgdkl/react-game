/**
 * Shared Redux selectors for the Aliens Go Home UI.
 *
 * Selectors are plain functions with no hidden state so both React
 * components (through `useSelector`) and the controller closure can read
 * consistent values from the same store.
 */

import { computeOverlayFromState } from '../utils/overlay.js';

export { selectGame, selectEngineStatus } from './gameSlice.js';
export { selectHelpOpen, selectLevelsOpen, selectStarted, selectUi } from './uiSlice.js';
export { selectProgress } from './progressSlice.js';

/**
 * Selects the active overlay id, or null when normal play is visible.
 *
 * @param {object} state Root Redux state.
 * @returns {'start' | 'help' | 'levels' | 'win' | 'lose' | null} Active overlay.
 */
export const selectOverlay = (state) => computeOverlayFromState(state);

/** Selects the active hint object or null. */
export const selectHint = (state) => (state.ui ? state.ui.hint : null);

/** Selects the latest visual flash descriptor or null. */
export const selectFlash = (state) => (state.ui ? state.ui.flash : null);

/** Selects the polite live-region announcement text. */
export const selectAnnouncement = (state) => (state.ui ? state.ui.announcement : '');

/** Selects the number of active species on the current board. */
export const selectSpeciesCount = (state) => (state.game ? state.game.speciesCount : 0);

/**
 * Checks whether normal mission controls should currently be locked.
 *
 * Controls lock whenever no game exists, the player has not started the
 * mission, any overlay is open, or the mission has finished.
 *
 * @param {object} state Root Redux state.
 * @returns {boolean} True when species, tools and shortcuts are locked.
 */
export const selectControlsLocked = (state) => {
  const game = state.game;
  const ui = state.ui;
  if (!game || !ui || !ui.started) {
    return true;
  }
  if (computeOverlayFromState(state) !== null) {
    return true;
  }
  return game.status !== 'playing';
};
