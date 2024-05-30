/**
 * Redux slice holding the persisted player progress.
 *
 * Persistence itself lives in the controller closure; this slice simply
 * mirrors the latest sanitised progress record returned by the storage
 * helpers so the UI can render best scores, unlocked levels and stars.
 */

import { createSlice } from '@reduxjs/toolkit';
import { normalizeProgress } from '../game/storage.js';

const progressSlice = createSlice({
  name: 'progress',
  initialState: normalizeProgress(undefined),
  reducers: {
    /**
     * Stores a fresh, normalised progress record.
     *
     * @param {object} _state Previous progress (unused).
     * @param {{ payload: object }} action Action carrying the latest progress.
     * @returns {object} Fresh sanitised progress record.
     */
    progressSynced(_state, action) {
      return normalizeProgress(action.payload);
    },
  },
});

export const { progressSynced } = progressSlice.actions;

/** Selects the progress record from the root Redux state. */
export const selectProgress = (state) => state.progress;

export default progressSlice.reducer;
