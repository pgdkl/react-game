/**
 * Redux thunks that encode the interface-side move rules.
 *
 * `attemptColor` is the single entry point used by both the palette
 * buttons and the app controller. It locks input while overlays are open
 * or the mission is not playing, delegates the rules to the pure engine
 * and translates results into UI state: flashed feedback, hint clearing
 * and polite live-region announcements.
 */

import { SPECIES, chooseColor } from '../game/index.js';
import { gameReplaced } from './gameSlice.js';
import { announcementSet, flashSet, hintCleared } from './uiSlice.js';
import { selectOverlay } from './selectors.js';

/** Monotonic counter so repeated flashes are distinguishable. */
let flashNonce = 0;

/**
 * Returns the next flash nonce.
 *
 * @returns {number} Positive integer nonce.
 */
export function nextFlashNonce() {
  flashNonce += 1;
  return flashNonce;
}

/**
 * Resolves a species metadata entry for a colour id.
 *
 * @param {unknown} color Candidate colour id.
 * @returns {{ id: string, name: string, colorName: string } | null} Species entry or null.
 */
function speciesFor(color) {
  if (!Number.isInteger(color) || color < 0 || color >= SPECIES.length) {
    return null;
  }
  return SPECIES[color];
}

/**
 * Attempts to charge the homing beam to `color`.
 *
 * Locked states (not started, overlay open, mission finished) and
 * rejected moves leave the engine state untouched, flash the palette or
 * board and announce a helpful reason. Valid moves dispatch the next
 * engine state, clear the active hint, flash a capture and announce the
 * rescued crew, fuel, score and any mission outcome.
 *
 * @param {number} color Species / colour id to charge the beam with.
 * @returns {(dispatch: Function, getState: Function) => { moved: boolean, reason?: string }} Thunk.
 */
export const attemptColor = (color) => (dispatch, getState) => {
  const state = getState();
  const game = state.game;
  const overlay = selectOverlay(state);
  const locked = !game || !state.ui.started || overlay !== null || game.status !== 'playing';
  if (locked) {
    const reason = !game || game.status !== 'playing' ? 'not-playing' : 'locked';
    dispatch(flashSet({
      kind: 'invalid',
      species: Number.isInteger(color) ? color : null,
      reason,
      nonce: nextFlashNonce(),
    }));
    dispatch(announcementSet('Moves are locked right now.'));
    return { moved: false, reason };
  }
  const result = chooseColor(game, color);
  if (!result.moved) {
    const reason = result.reason;
    const species = speciesFor(color);
    let message = "That beam can't be charged right now.";
    if (reason === 'same-color') {
      const beam = species || speciesFor(game.beamColor);
      message = `The beam is already ${beam ? beam.name : 'charged'}.`;
    } else if (reason === 'no-capture') {
      message = `${species ? species.name : 'That species'} can't reach the homing field yet.`;
    }
    dispatch(flashSet({
      kind: 'invalid',
      species: species ? color : null,
      reason,
      nonce: nextFlashNonce(),
    }));
    dispatch(announcementSet(message));
    return { moved: false, reason };
  }
  const next = result.state;
  dispatch(gameReplaced(next));
  const events = Array.isArray(next.lastEvents) ? next.lastEvents : [];
  const beamEvent = events.find((event) => event && event.type === 'beam');
  const species = speciesFor(color) || speciesFor(next.beamColor);
  const count = beamEvent ? beamEvent.count : 0;
  const points = beamEvent ? beamEvent.points : 0;
  const streak = beamEvent && typeof beamEvent.streak === 'number' ? beamEvent.streak : next.streak;
  const plural = count === 1 ? '' : 's';
  let message = `Rescued ${count} ${species ? species.name : 'alien'}${plural} for ${points} points. Fuel ${next.movesLeft} left. Score ${next.score}.`;
  if (next.status === 'won') {
    message += ' All aliens are home!';
  } else if (next.status === 'lost') {
    message += ` The fuel is spent — ${next.capturedCount} of ${next.totalAliens} aliens made it aboard.`;
  }
  dispatch(gameReplaced(next));
  dispatch(hintCleared());
  dispatch(flashSet({
    kind: 'capture',
    species: species ? color : null,
    count,
    points,
    streak,
    nonce: nextFlashNonce(),
  }));
  dispatch(announcementSet(message));
  return { moved: true };
};
