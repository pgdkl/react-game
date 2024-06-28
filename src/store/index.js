/**
 * Redux Toolkit store factory for Aliens Go Home.
 *
 * The store combines three plain slices: `game` (pure engine state),
 * `ui` (transient interface flags) and `progress` (persisted player
 * progress). Persistence and timers stay outside the store so slices
 * remain trivially unit-testable in isolation.
 */

import { configureStore } from '@reduxjs/toolkit';
import { normalizeProgress } from '../game/storage.js';
import gameReducer from './gameSlice.js';
import uiReducer, { initialUiState } from './uiSlice.js';
import progressReducer from './progressSlice.js';

/**
 * Creates the application Redux store.
 *
 * @param {{
 *   engineState?: object | null,
 *   progress?: object,
 *   startOptions?: { started?: boolean, animations?: boolean }
 * }} [options] Initial store contents.
 * @returns {import('@reduxjs/toolkit').EnhancedStore} Configured store.
 */
export function createAppStore(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const startOptions = opts.startOptions && typeof opts.startOptions === 'object' ? opts.startOptions : {};
  const engineState = opts.engineState === undefined ? null : opts.engineState;
  const preloadedState = {
    game: engineState,
    ui: { ...initialUiState, started: Boolean(startOptions.started) },
    progress: normalizeProgress(opts.progress),
  };
  return configureStore({
    reducer: {
      game: gameReducer,
      ui: uiReducer,
      progress: progressReducer,
    },
    preloadedState,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware({
      serializableCheck: false,
      immutableCheck: false,
    }),
    devTools: false,
  });
}

export { default as gameReducer, gameReplaced } from './gameSlice.js';
export { default as uiReducer, initialUiState } from './uiSlice.js';
export { default as progressReducer, progressSynced } from './progressSlice.js';
export * from './selectors.js';

export default createAppStore;
