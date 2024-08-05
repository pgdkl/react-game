/**
 * Window-level keyboard shortcuts for the game view.
 *
 * Listens on `window` while mounted and removes the listener on unmount
 * (including when the controller is destroyed). Resolution rules live in
 * `src/utils/keyboard.js` so this hook only maps actions to controller
 * calls.
 */

import { useEffect } from 'react';
import { resolveShortcut } from '../utils/keyboard.js';

/**
 * Installs the global keyboard shortcut listener.
 *
 * @param {object | null | undefined} controller App controller.
 * @param {{
 *   overlay?: string | null,
 *   started?: boolean,
 *   status?: string | null,
 *   speciesCount?: number,
 *   onRestart?: Function
 * }} [context] Current UI context and optional restart focus callback.
 */
export function useGameShortcuts(controller, context = {}) {
  const {
    overlay = null,
    started = false,
    status = null,
    speciesCount = 0,
    onRestart,
  } = context;

  useEffect(() => {
    if (!controller || typeof window === 'undefined') {
      return undefined;
    }
    const handleKeyDown = (event) => {
      const action = resolveShortcut(event, { overlay, started, status, speciesCount });
      if (!action) {
        return;
      }
      switch (action.type) {
        case 'close-overlay':
          controller.closeOverlay();
          break;
        case 'color':
          controller.selectColor(action.color);
          break;
        case 'undo':
          controller.undo();
          break;
        case 'hint':
          controller.showHint();
          break;
        case 'restart':
          controller.restartLevel();
          if (typeof onRestart === 'function') {
            onRestart();
          }
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [controller, overlay, started, status, speciesCount, onRestart]);
}

export default useGameShortcuts;
