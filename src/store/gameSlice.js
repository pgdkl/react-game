/**
 * Redux slice holding the current engine state.
 *
 * The slice is a thin container: every transition is computed by the pure
 * engine and the resulting state object is swapped in wholesale through
 * `gameReplaced`, so Redux never mutates engine data in place.
 */

import { createSlice } from '@reduxjs/toolkit';

/** Initial game state before `createAppStore` preloads an engine state. */
export const initialGameState = null;

const gameSlice = createSlice({
  name: 'game',
  initialState: initialGameState,
  reducers: {
    /**
     * Replaces the stored engine state with a freshly computed one.
     *
     * @param {object | null} _state Previous engine state (unused).
     * @param {{ payload: object }} action Action carrying the next engine state.
     * @returns {object} The engine state from the action payload.
     */
    gameReplaced(_state, action) {
      return action.payload;
    },
  },
});

export const { gameReplaced } = gameSlice.actions;

/** Selects the engine state from the root Redux state. */
export const selectGame = (state) => state.game;

/** Selects the current mission status (`'playing'`, `'won'` or `'lost'`). */
export const selectEngineStatus = (state) => (state.game ? state.game.status : null);

export default gameSlice.reducer;
