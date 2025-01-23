/**
 * Accessible modal dialog shell used by every overlay.
 *
 * Renders a fixed backdrop with `data-overlay` plus a `role="dialog"`
 * panel marked `aria-modal="true"` and labelled by its heading id. On
 * mount it moves focus to the initial action (or first focusable
 * control), traps Tab and Shift+Tab inside the dialog and optionally
 * restores focus to the trigger when it closes. Backdrop clicks close
 * only dismissible dialogs; Escape handling lives in the global keyboard
 * hook so it shares the controller's overlay rules.
 */

import { useEffect, useRef } from 'react';
import {
  focusElement,
  focusSelector,
  getFocusableElements,
  getRememberedFocusTarget,
  trapTabKey,
} from '../utils/focus.js';

/**
 * Checks whether an element is a valid, enabled trigger outside overlays.
 *
 * @param {Element | null | undefined} element Candidate element.
 * @returns {boolean} True when focusing it is safe and meaningful.
 */
function isUsableTrigger(element) {
  if (!element || typeof element !== 'object' || typeof element.focus !== 'function') {
    return false;
  }
  if (typeof document !== 'undefined' && element === document.body) {
    return false;
  }
  if (element.isConnected === false || element.disabled === true) {
    return false;
  }
  if (typeof element.closest === 'function' && element.closest('[data-overlay]')) {
    return false;
  }
  return true;
}

/**
 * Renders a modal overlay.
 *
 * @param {{
 *   overlay: 'start' | 'help' | 'levels' | 'win' | 'lose',
 *   labelledBy: string,
 *   className?: string,
 *   initialFocusSelector?: string | null,
 *   restoreFocus?: boolean,
 *   closeOnBackdrop?: boolean,
 *   onBackdropClose?: Function | null,
 *   children?: import('react').ReactNode
 * }} props Modal configuration.
 */
export function Modal({
  overlay,
  labelledBy,
  className = '',
  initialFocusSelector = null,
  restoreFocus = false,
  closeOnBackdrop = false,
  onBackdropClose = null,
  children,
}) {
  const dialogRef = useRef(null);
  const restoreRef = useRef(restoreFocus);
  restoreRef.current = restoreFocus;
  const selectorRef = useRef(initialFocusSelector);
  selectorRef.current = initialFocusSelector;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return undefined;
    }
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    const previous = isUsableTrigger(active) ? active : getRememberedFocusTarget();
    const selector = selectorRef.current;
    let focused = selector ? focusSelector(dialog, selector) : null;
    if (!focused) {
      const focusables = getFocusableElements(dialog);
      const target = focusables.length > 0 ? focusables[0] : dialog;
      focusElement(target);
    }
    return () => {
      if (!restoreRef.current) {
        return;
      }
      if (isUsableTrigger(previous)) {
        focusElement(previous);
        if (typeof document !== 'undefined' && document.activeElement === previous) {
          return;
        }
      }
      const fallback = typeof document !== 'undefined'
        ? document.querySelector('.species-button:not([disabled])')
        : null;
      if (fallback) {
        focusElement(fallback);
      }
    };
  }, []);

  const handleBackdropClick = (event) => {
    if (!closeOnBackdrop || typeof onBackdropClose !== 'function') {
      return;
    }
    if (event.target === event.currentTarget) {
      onBackdropClose();
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Tab') {
      trapTabKey(event, dialogRef.current);
    }
  };

  return (
    <div className="overlay" data-overlay={overlay} onClick={handleBackdropClick}>
      <div
        ref={dialogRef}
        className={`modal${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        {children}
      </div>
    </div>
  );
}

export default Modal;
