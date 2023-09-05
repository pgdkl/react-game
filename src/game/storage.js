/**
 * Progress persistence helpers.
 *
 * All functions in this module are defensive by design: they accept raw
 * localStorage-like objects, safe-storage wrappers, undefined, or objects
 * whose methods throw, and they never throw themselves.
 */

import { STORAGE_KEY } from './constants.js';

export { STORAGE_KEY };

/**
 * Default, deeply frozen progress record.
 *
 * @type {Readonly<{
 *   bestScore: number,
 *   highestLevel: number,
 *   lastPlayedLevel: number,
 *   gamesWon: number,
 *   totalAliensRescued: number,
 *   starsByLevel: Readonly<Record<string, number>>
 * }>}
 */
export const DEFAULT_PROGRESS = Object.freeze({
  bestScore: 0,
  highestLevel: 1,
  lastPlayedLevel: 1,
  gamesWon: 0,
  totalAliensRescued: 0,
  starsByLevel: Object.freeze({}),
});

/**
 * Creates a fresh mutable copy of the default progress record.
 *
 * @returns {{
 *   bestScore: number,
 *   highestLevel: number,
 *   lastPlayedLevel: number,
 *   gamesWon: number,
 *   totalAliensRescued: number,
 *   starsByLevel: Record<string, number>
 * }} Fresh default progress.
 */
function createDefaultProgress() {
  return {
    bestScore: 0,
    highestLevel: 1,
    lastPlayedLevel: 1,
    gamesWon: 0,
    totalAliensRescued: 0,
    starsByLevel: {},
  };
}

/**
 * Wraps a localStorage-like object so every operation is exception-safe.
 *
 * Missing methods, undefined storage and throwing methods are all handled:
 * `get` returns `null`, `set` and `remove` return `false`.
 *
 * @param {Storage | { getItem?: Function, setItem?: Function, removeItem?: Function } | undefined | null} storage
 *   Backing storage object.
 * @returns {{
 *   get: (key: string) => string | null,
 *   set: (key: string, value: string) => boolean,
 *   remove: (key: string) => boolean
 * }} Safe storage facade.
 */
export function createSafeStorage(storage) {
  const target = storage;
  return {
    get(key) {
      try {
        if (!target || typeof target.getItem !== 'function') {
          return null;
        }
        const raw = target.getItem(key);
        if (typeof raw === 'string') {
          return raw;
        }
        return raw === null || raw === undefined ? null : String(raw);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        if (!target || typeof target.setItem !== 'function') {
          return false;
        }
        target.setItem(key, typeof value === 'string' ? value : String(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(key) {
      try {
        if (!target || typeof target.removeItem !== 'function') {
          return false;
        }
        target.removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
  };
}
