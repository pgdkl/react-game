/**
 * Pure keyboard shortcut resolution for Aliens Go Home.
 *
 * The resolver never touches the DOM beyond inspecting the event target,
 * which keeps shortcut rules easy to unit-test:
 *
 * - Modified presses (Ctrl, Meta, Alt) and editable targets are ignored.
 * - While Help or Levels is open only Escape is handled (closes overlay).
 * - While Start, Win or Lose overlays are open game shortcuts are ignored
 *   so native button activation (Enter/Space) keeps working untouched.
 * - During normal play digits 1-6 charge species, U undoes, H hints and
 *   R restarts the level.
 */

/** Overlays that accept the Escape key. */
const ESCAPE_OVERLAYS = new Set(['help', 'levels']);

/**
 * Checks whether an event target is an editable form control or rich
 * text host where game shortcuts must never fire.
 *
 * @param {EventTarget | null | undefined} target Keyboard event target.
 * @returns {boolean} True for input, textarea, select and contenteditable hosts.
 */
export function isEditableTarget(target) {
  if (!target || typeof target !== 'object') {
    return false;
  }
  const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (target.isContentEditable === true) {
    return true;
  }
  if (typeof target.closest === 'function') {
    const editable = target.closest('[contenteditable]');
    if (editable) {
      const value = typeof editable.getAttribute === 'function'
        ? editable.getAttribute('contenteditable')
        : null;
      if (value !== 'false') {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks whether a keyboard event carries a shortcut-blocking modifier.
 *
 * Shift is allowed so uppercase letters still trigger letter shortcuts.
 *
 * @param {KeyboardEvent | { ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean }} event Keyboard event.
 * @returns {boolean} True when Ctrl, Meta or Alt is held.
 */
export function hasBlockingModifier(event) {
  return Boolean(event && (event.ctrlKey || event.metaKey || event.altKey));
}

/**
 * Resolves a keyboard event into a game action descriptor.
 *
 * @param {KeyboardEvent | null | undefined} event Keyboard event.
 * @param {{
 *   overlay?: string | null,
 *   started?: boolean,
 *   status?: string | null,
 *   speciesCount?: number
 * }} [context] Current interface and engine context.
 * @returns {{
 *   type: 'close-overlay' | 'color' | 'undo' | 'hint' | 'restart',
 *   color?: number
 * } | null} Action to perform, or null when the event is ignored.
 */
export function resolveShortcut(event, context = {}) {
  if (!event || event.defaultPrevented) {
    return null;
  }
  if (hasBlockingModifier(event) || isEditableTarget(event.target)) {
    return null;
  }
  const ctx = context && typeof context === 'object' ? context : {};
  const overlay = ctx.overlay ?? null;
  const key = typeof event.key === 'string' ? event.key : '';
  if (overlay !== null) {
    if (ESCAPE_OVERLAYS.has(overlay) && key === 'Escape') {
      return { type: 'close-overlay' };
    }
    return null;
  }
  if (!ctx.started || ctx.status !== 'playing') {
    return null;
  }
  if (key.length === 1 && key >= '1' && key <= '6') {
    const color = Number(key) - 1;
    const speciesCount = Number.isInteger(ctx.speciesCount) ? ctx.speciesCount : 0;
    if (color >= 0 && color < speciesCount) {
      return { type: 'color', color };
    }
    return null;
  }
  if (key === 'u' || key === 'U') {
    return { type: 'undo' };
  }
  if (key === 'h' || key === 'H') {
    return { type: 'hint' };
  }
  if (key === 'r' || key === 'R') {
    return { type: 'restart' };
  }
  return null;
}
