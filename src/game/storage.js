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

/**
 * Sanitises a non-negative integer counter.
 *
 * @param {unknown} value Raw counter.
 * @returns {number} Non-negative safe integer, or 0 when invalid.
 */
function sanitizeCount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  const floored = Math.floor(value);
  return floored > 0 ? floored : 0;
}

/**
 * Sanitises a level number into an integer in 1..9999.
 *
 * @param {unknown} value Raw level number.
 * @returns {number} Sanitised level.
 */
function sanitizeLevel(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 1;
  }
  const floored = Math.floor(value);
  if (floored < 1) {
    return 1;
  }
  return Math.min(9999, floored);
}

/**
 * Extracts the valid subset of a stars-by-level map.
 *
 * Only own enumerable keys that are canonical positive integers in
 * 1..9999 with integer star values in 1..3 are kept.
 *
 * @param {unknown} value Raw map.
 * @returns {Record<string, number>} Fresh sanitised map.
 */
function sanitizeStarsByLevel(value) {
  const starsByLevel = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return starsByLevel;
  }
  for (const key of Object.keys(value)) {
    if (!/^[1-9][0-9]*$/.test(key)) {
      continue;
    }
    const levelNumber = Number(key);
    if (!Number.isSafeInteger(levelNumber) || levelNumber < 1 || levelNumber > 9999) {
      continue;
    }
    const stars = value[key];
    if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 3) {
      continue;
    }
    starsByLevel[key] = stars;
  }
  return starsByLevel;
}

/**
 * Produces a fresh, sanitised progress record from arbitrary input.
 *
 * - Counters (`bestScore`, `gamesWon`, `totalAliensRescued`) become
 *   non-negative floored integers; invalid values become 0.
 * - Levels (`highestLevel`, `lastPlayedLevel`) become floored integers
 *   in 1..9999; invalid values become 1.
 * - `starsByLevel` keeps only canonical positive integer keys in
 *   1..9999 mapped to integer values in 1..3.
 * - Extra keys are ignored and the result never shares objects with the
 *   input.
 *
 * @param {unknown} value Raw progress candidate.
 * @returns {{
 *   bestScore: number,
 *   highestLevel: number,
 *   lastPlayedLevel: number,
 *   gamesWon: number,
 *   totalAliensRescued: number,
 *   starsByLevel: Record<string, number>
 * }} Fresh sanitised progress.
 */
export function normalizeProgress(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    bestScore: sanitizeCount(source.bestScore),
    highestLevel: sanitizeLevel(source.highestLevel),
    lastPlayedLevel: sanitizeLevel(source.lastPlayedLevel),
    gamesWon: sanitizeCount(source.gamesWon),
    totalAliensRescued: sanitizeCount(source.totalAliensRescued),
    starsByLevel: sanitizeStarsByLevel(source.starsByLevel),
  };
}

/**
 * Checks whether a value already looks like a safe-storage facade.
 *
 * @param {unknown} storage Candidate storage.
 * @returns {boolean} True when `get`, `set` and `remove` are functions.
 */
function isSafeStorage(storage) {
  return Boolean(storage)
    && typeof storage.get === 'function'
    && typeof storage.set === 'function'
    && typeof storage.remove === 'function';
}

/**
 * Reads a raw string value from either a safe-storage facade or a raw
 * localStorage-like object.
 *
 * @param {unknown} storage Storage candidate.
 * @param {string} key Storage key.
 * @returns {string | null} Raw value or null.
 */
function readRaw(storage, key) {
  if (isSafeStorage(storage)) {
    try {
      const value = storage.get(key);
      return typeof value === 'string' ? value : null;
    } catch {
      return null;
    }
  }
  return createSafeStorage(storage).get(key);
}

/**
 * Writes a raw string value to either a safe-storage facade or a raw
 * localStorage-like object.
 *
 * @param {unknown} storage Storage candidate.
 * @param {string} key Storage key.
 * @param {string} value Serialised value.
 * @returns {boolean} True when the write reported success.
 */
function writeRaw(storage, key, value) {
  if (isSafeStorage(storage)) {
    try {
      return Boolean(storage.set(key, value));
    } catch {
      return false;
    }
  }
  return createSafeStorage(storage).set(key, value);
}

/**
 * Removes a key from either a safe-storage facade or a raw
 * localStorage-like object.
 *
 * @param {unknown} storage Storage candidate.
 * @param {string} key Storage key.
 * @returns {boolean} True when removal reported success.
 */
function removeRaw(storage, key) {
  if (isSafeStorage(storage)) {
    try {
      return Boolean(storage.remove(key));
    } catch {
      return false;
    }
  }
  return createSafeStorage(storage).remove(key);
}

/**
 * Loads and sanitises progress from storage.
 *
 * Missing, corrupt or unreadable data resolves to a fresh copy of the
 * defaults. Raw localStorage-like objects and safe-storage facades are
 * both accepted, and the function never throws.
 *
 * @param {unknown} storage Storage candidate.
 * @returns {ReturnType<typeof normalizeProgress>} Fresh progress record.
 */
export function loadProgress(storage) {
  try {
    const raw = readRaw(storage, STORAGE_KEY);
    if (typeof raw !== 'string' || raw.length === 0) {
      return createDefaultProgress();
    }
    return normalizeProgress(JSON.parse(raw));
  } catch {
    return createDefaultProgress();
  }
}

/**
 * Sanitises, serialises and persists progress, returning the normalised
 * record that was written. Storage failures are swallowed.
 *
 * @param {unknown} storage Storage candidate.
 * @param {unknown} progress Progress candidate to save.
 * @returns {ReturnType<typeof normalizeProgress>} Fresh normalised progress.
 */
export function saveProgress(storage, progress) {
  let normalized;
  try {
    normalized = normalizeProgress(progress);
  } catch {
    normalized = createDefaultProgress();
  }
  try {
    writeRaw(storage, STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Storage is best-effort; callers still receive the normalised record.
  }
  return normalized;
}

/**
 * Updates the stored best score when the given score is higher.
 *
 * Non-finite or lower scores leave storage untouched. Returns the
 * resulting progress record.
 *
 * @param {unknown} storage Storage candidate.
 * @param {number} score Candidate best score.
 * @returns {ReturnType<typeof normalizeProgress>} Resulting progress.
 */
export function recordBestScore(storage, score) {
  let progress;
  try {
    progress = loadProgress(storage);
  } catch {
    progress = createDefaultProgress();
  }
  try {
    if (typeof score === 'number' && Number.isFinite(score)) {
      const candidate = Math.max(0, Math.floor(score));
      if (candidate > progress.bestScore) {
        progress.bestScore = candidate;
        return saveProgress(storage, progress);
      }
    }
  } catch {
    // Fall through and return the best progress we have.
  }
  return progress;
}

/**
 * Records the outcome of a mission and persists the resulting progress.
 *
 * - `bestScore` keeps the maximum of the stored and new scores.
 * - On a win: `gamesWon` increments, `highestLevel` advances to at least
 *   `level + 1`, `lastPlayedLevel` becomes `level + 1`, and the level's
 *   star rating only improves (never downgrades).
 * - On a loss: `lastPlayedLevel` becomes `level`; `highestLevel`,
 *   `gamesWon` and stars stay unchanged.
 * - `totalAliensRescued` grows by the non-negative integer rescued count.
 *
 * Levels and the `level + 1` progression are capped at 9999. The
 * function never throws.
 *
 * @param {unknown} storage Storage candidate.
 * @param {{ level?: number, score?: number, won?: boolean, stars?: number, aliensRescued?: number }} [result]
 *   Mission result.
 * @returns {ReturnType<typeof normalizeProgress>} Saved progress record.
 */
export function recordResult(storage, result = {}) {
  const outcome = result && typeof result === 'object' ? result : {};
  try {
    const progress = loadProgress(storage);
    const level = sanitizeLevel(outcome.level);
    const score = typeof outcome.score === 'number' && Number.isFinite(outcome.score)
      ? Math.max(0, Math.floor(outcome.score))
      : 0;
    if (score > progress.bestScore) {
      progress.bestScore = score;
    }
    if (outcome.won) {
      progress.gamesWon += 1;
      const nextLevel = Math.min(9999, level + 1);
      progress.highestLevel = Math.min(9999, Math.max(progress.highestLevel, nextLevel));
      progress.lastPlayedLevel = nextLevel;
      const rawStars = typeof outcome.stars === 'number' && Number.isFinite(outcome.stars)
        ? Math.floor(outcome.stars)
        : 0;
      const stars = Math.min(3, Math.max(0, rawStars));
      if (stars > 0) {
        const key = String(level);
        const previousStars = progress.starsByLevel[key] || 0;
        if (stars > previousStars) {
          progress.starsByLevel[key] = stars;
        }
      }
    } else {
      progress.lastPlayedLevel = Math.min(9999, level);
    }
    const rescued = typeof outcome.aliensRescued === 'number'
      && Number.isFinite(outcome.aliensRescued)
      && outcome.aliensRescued > 0
      ? Math.floor(outcome.aliensRescued)
      : 0;
    progress.totalAliensRescued = sanitizeCount(progress.totalAliensRescued + rescued);
    return saveProgress(storage, progress);
  } catch {
    return createDefaultProgress();
  }
}

/**
 * Removes persisted progress and returns a fresh copy of the defaults.
 *
 * @param {unknown} storage Storage candidate.
 * @returns {ReturnType<typeof normalizeProgress>} Fresh default progress.
 */
export function resetProgress(storage) {
  try {
    removeRaw(storage, STORAGE_KEY);
  } catch {
    // Reset still succeeds logically even when storage refuses removal.
  }
  return createDefaultProgress();
}
