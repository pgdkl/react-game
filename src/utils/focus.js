/**
 * Focus-management helpers shared by dialogs and the app shell.
 *
 * These utilities are defensive about missing nodes (for example after
 * an overlay unmounts) and work in jsdom as well as real browsers.
 */

/** Selector for naturally focusable, enabled elements inside a dialog. */
export const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** Last focused control outside any overlay, used to restore dialog focus. */
let rememberedFocusTarget = null;

/**
 * Records a control outside overlays as the preferred focus target to
 * restore after a dismissible dialog closes.
 *
 * @param {HTMLElement | null | undefined} target Trigger element.
 */
export function rememberFocusTarget(target) {
  if (!target || typeof target !== 'object' || typeof target.focus !== 'function') {
    return;
  }
  if (typeof target.closest === 'function' && target.closest('[data-overlay]')) {
    return;
  }
  rememberedFocusTarget = target;
}

/**
 * Returns the last remembered focus target, if any.
 *
 * @returns {HTMLElement | null} Remembered trigger element.
 */
export function getRememberedFocusTarget() {
  return rememberedFocusTarget;
}

/**
 * Clears the remembered focus target.
 */
export function clearRememberedFocusTarget() {
  rememberedFocusTarget = null;
}

/**
 * Attempts to focus an element, ignoring disconnected or disabled nodes.
 *
 * @param {HTMLElement | null | undefined} element Candidate element.
 * @returns {boolean} True when focus was invoked on an eligible element.
 */
export function focusElement(element) {
  if (!element || typeof element !== 'object') {
    return false;
  }
  if (element.isConnected === false || element.disabled === true) {
    return false;
  }
  if (typeof element.focus !== 'function') {
    return false;
  }
  try {
    element.focus({ preventScroll: true });
    return true;
  } catch {
    try {
      element.focus();
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Collects enabled, visible focusable elements inside a container.
 *
 * @param {HTMLElement | null | undefined} container Dialog root element.
 * @returns {HTMLElement[]} Focusable elements in document order.
 */
export function getFocusableElements(container) {
  if (!container || typeof container.querySelectorAll !== 'function') {
    return [];
  }
  const candidates = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR));
  return candidates.filter((element) => {
    if (!element) {
      return false;
    }
    if (element.hasAttribute && (element.hasAttribute('hidden') || element.getAttribute('aria-hidden') === 'true')) {
      return false;
    }
    if (element.disabled === true) {
      return false;
    }
    if (element.getAttribute && element.getAttribute('tabindex') === '-1') {
      return false;
    }
    return true;
  });
}

/**
 * Focuses the first matching element inside a container.
 *
 * @param {HTMLElement | null | undefined} container Search root.
 * @param {string} selector CSS selector for the preferred target.
 * @returns {HTMLElement | null} The focused element, or null.
 */
export function focusSelector(container, selector) {
  if (!container || typeof container.querySelector !== 'function' || !selector) {
    return null;
  }
  const target = container.querySelector(selector);
  if (focusElement(target)) {
    return target;
  }
  return null;
}

/**
 * Focuses the first enabled species button in the palette.
 *
 * Used after starting, restarting or advancing a mission, and as a
 * fallback when a dialog trigger is no longer available.
 *
 * @param {ParentNode} [root=document] Search root.
 * @returns {HTMLElement | null} The focused species button, or null.
 */
export function focusFirstEnabledSpecies(root) {
  const scope = root && typeof root.querySelector === 'function' ? root : document;
  if (!scope || typeof scope.querySelector !== 'function') {
    return null;
  }
  const target = scope.querySelector('.species-button:not([disabled])')
    || scope.querySelector('.palette button:not([disabled])');
  if (target && focusElement(target)) {
    return target;
  }
  return null;
}

/**
 * Keeps Tab and Shift+Tab cycling inside a dialog container.
 *
 * @param {KeyboardEvent} event Keyboard event.
 * @param {HTMLElement | null | undefined} container Dialog root element.
 * @returns {boolean} True when the event was intercepted and default prevented.
 */
export function trapTabKey(event, container) {
  if (!event || event.key !== 'Tab' || !container) {
    return false;
  }
  const focusable = getFocusableElements(container);
  if (focusable.length === 0) {
    if (typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    return true;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  const inside = Boolean(active && typeof container.contains === 'function' && container.contains(active));
  if (event.shiftKey) {
    if (!inside || active === first || active === container) {
      if (typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      focusElement(last);
      return true;
    }
    return false;
  }
  if (!inside || active === last) {
    if (typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    focusElement(first);
    return true;
  }
  return false;
}
