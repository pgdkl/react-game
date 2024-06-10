/**
 * Redux slice for transient interface state.
 *
 * Tracks whether the mission view has started, which dialog overlay is
 * open, the active hint, the latest visual flash and the live-region
 * announcement text. Persistence and engine rules never live here.
 */

import { createSlice } from '@reduxjs/toolkit';

/** Complete initial interface state. */
export const initialUiState = {
  started: false,
  helpOpen: false,
  levelsOpen: false,
  hint: null,
  flash: null,
  announcement: '',
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: initialUiState,
  reducers: {
    /** Sets whether the player has entered the mission view. */
    startedSet(state, action) {
      state.started = Boolean(action.payload);
    },
    /** Opens the How to play dialog. */
    helpOpened(state) {
      state.helpOpen = true;
      state.levelsOpen = false;
    },
    /** Closes the How to play dialog. */
    helpClosed(state) {
      state.helpOpen = false;
    },
    /** Opens the level chooser dialog. */
    levelsOpened(state) {
      state.levelsOpen = true;
      state.helpOpen = false;
    },
    /** Closes the level chooser dialog. */
    levelsClosed(state) {
      state.levelsOpen = false;
    },
    /** Closes any dismissible dialog overlay. */
    overlayClosed(state) {
      state.helpOpen = false;
      state.levelsOpen = false;
    },
    /**
     * Stores the active hint or clears it when given a nullish payload.
     *
     * @param {object} state Current UI slice state.
     * @param {{ payload?: object | null }} action Hint object or null.
     */
    hintSet(state, action) {
      state.hint = action.payload && typeof action.payload === 'object' ? action.payload : null;
    },
    /** Clears the active hint. */
    hintCleared(state) {
      state.hint = null;
    },
    /**
     * Stores the latest visual flash event (invalid move, capture, undo).
     *
     * @param {object} state Current UI slice state.
     * @param {{ payload?: object | null }} action Flash descriptor or null.
     */
    flashSet(state, action) {
      state.flash = action.payload && typeof action.payload === 'object' ? action.payload : null;
    },
    /** Clears the latest visual flash event. */
    flashCleared(state) {
      state.flash = null;
    },
    /**
     * Updates the polite live-region announcement text.
     *
     * @param {object} state Current UI slice state.
     * @param {{ payload?: unknown }} action Announcement string.
     */
    announcementSet(state, action) {
      state.announcement = typeof action.payload === 'string' ? action.payload : '';
    },
    /**
     * Resets transient interface state when a fresh game is loaded.
     *
     * @param {object} state Current UI slice state.
     * @param {{ payload?: { started?: boolean } }} action Optional started flag.
     */
    uiResetForGame(state, action) {
      const payload = action.payload && typeof action.payload === 'object' ? action.payload : {};
      state.started = typeof payload.started === 'boolean' ? payload.started : true;
      state.helpOpen = false;
      state.levelsOpen = false;
      state.hint = null;
      state.flash = null;
      state.announcement = '';
    },
  },
});

export const {
  startedSet,
  helpOpened,
  helpClosed,
  levelsOpened,
  levelsClosed,
  overlayClosed,
  hintSet,
  hintCleared,
  flashSet,
  flashCleared,
  announcementSet,
  uiResetForGame,
} = uiSlice.actions;

/** Selects the UI slice from the root Redux state. */
export const selectUi = (state) => state.ui;

/** Selects whether the mission view has started. */
export const selectStarted = (state) => state.ui.started;

/** Selects whether the How to play dialog is open. */
export const selectHelpOpen = (state) => state.ui.helpOpen;

/** Selects whether the level chooser dialog is open. */
export const selectLevelsOpen = (state) => state.ui.levelsOpen;

export default uiSlice.reducer;
