/**
 * Pure helpers for deriving which overlay (if any) should be visible.
 *
 * Overlay priority is fixed and shared by the Redux selectors, the app
 * controller and the UI tests:
 *
 * 1. not started -> `start`
 * 2. help dialog open -> `help`
 * 3. level chooser open -> `levels`
 * 4. engine status `won` -> `win`
 * 5. engine status `lost` -> `lose`
 * 6. otherwise no overlay (`null`)
 */

/** Canonical overlay identifiers. */
export const OVERLAY = Object.freeze({
  START: 'start',
  HELP: 'help',
  LEVELS: 'levels',
  WIN: 'win',
  LOSE: 'lose',
});

/**
 * Computes the active overlay from UI flags and the engine status.
 *
 * @param {{ started?: boolean, helpOpen?: boolean, levelsOpen?: boolean } | null | undefined} ui UI flags.
 * @param {string | null | undefined} engineStatus Engine mission status.
 * @returns {'start' | 'help' | 'levels' | 'win' | 'lose' | null} Active overlay id.
 */
export function computeOverlay(ui, engineStatus) {
  const flags = ui && typeof ui === 'object' ? ui : {};
  if (!flags.started) {
    return OVERLAY.START;
  }
  if (flags.helpOpen) {
    return OVERLAY.HELP;
  }
  if (flags.levelsOpen) {
    return OVERLAY.LEVELS;
  }
  if (engineStatus === 'won') {
    return OVERLAY.WIN;
  }
  if (engineStatus === 'lost') {
    return OVERLAY.LOSE;
  }
  return null;
}

/**
 * Computes the active overlay directly from a root Redux state object.
 *
 * @param {{ ui?: object, game?: { status?: string } | null } | null | undefined} state Root Redux state.
 * @returns {'start' | 'help' | 'levels' | 'win' | 'lose' | null} Active overlay id.
 */
export function computeOverlayFromState(state) {
  if (!state || typeof state !== 'object') {
    return OVERLAY.START;
  }
  const status = state.game && typeof state.game === 'object' ? state.game.status : null;
  return computeOverlay(state.ui, status);
}

/**
 * Checks whether an overlay can be dismissed with Escape or the backdrop.
 *
 * Only the informational help and level chooser dialogs are dismissible;
 * start, win and lose screens require an explicit choice.
 *
 * @param {string | null | undefined} overlay Overlay id.
 * @returns {boolean} True for `help` and `levels`.
 */
export function isDismissibleOverlay(overlay) {
  return overlay === OVERLAY.HELP || overlay === OVERLAY.LEVELS;
}

/**
 * Checks whether an overlay is a mission-result screen.
 *
 * @param {string | null | undefined} overlay Overlay id.
 * @returns {boolean} True for `win` and `lose`.
 */
export function isResultOverlay(overlay) {
  return overlay === OVERLAY.WIN || overlay === OVERLAY.LOSE;
}

/**
 * Checks whether an overlay blocks normal board interactions.
 *
 * @param {string | null | undefined} overlay Overlay id.
 * @returns {boolean} True whenever any overlay is visible.
 */
export function isOverlayOpen(overlay) {
  return typeof overlay === 'string' && overlay.length > 0;
}
