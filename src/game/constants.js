/**
 * Shared constants for the Aliens Go Home engine.
 *
 * Every value in this module is a plain primitive or a deeply frozen
 * structure so it can be imported anywhere without risk of mutation.
 */

/** Default number of rows on a board. */
export const ROWS = 9;

/** Default number of columns on a board. */
export const COLS = 9;

/** Fallback seed used whenever a seed cannot be normalised to a non-zero value. */
export const DEFAULT_SEED = 2654435761;

/** Key used to persist campaign progress in localStorage-like storage. */
export const STORAGE_KEY = 'aliensGoHome.progress.v1';

/** Highest swarm streak multiplier reachable in the scoring formula. */
export const MAX_MULTIPLIER = 5;

/** Minimum number of aliens captured in one move to grow the swarm streak. */
export const SWARM_MIN = 2;

/** Base points awarded for each captured alien before multiplier. */
export const BASE_POINTS_PER_ALIEN = 10;

/** Extra points per captured alien beyond the first one (swarm bonus). */
export const SWARM_BONUS_PER_EXTRA = 5;

/** Points awarded for every unused fuel unit when a mission is won. */
export const FUEL_BONUS_PER_MOVE = 25;

/** Fraction of total fuel that must remain to earn three stars. */
export const THREE_STAR_RATIO = 0.35;

/** Fraction of total fuel that must remain to earn two stars. */
export const TWO_STAR_RATIO = 0.15;

/** Minimum number of playable species on a board. */
export const MIN_SPECIES = 3;

/** Maximum number of playable species on a board (also the roster size). */
export const MAX_SPECIES = 6;

/**
 * Recursively freezes a value and every nested object that has not been
 * frozen yet.
 *
 * @template T
 * @param {T} value Value to freeze.
 * @returns {T} The same value, frozen.
 */
function deepFreeze(value) {
  if (value && (typeof value === 'object' || typeof value === 'function') && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
}

/**
 * Roster of alien species. The array index is the species / colour id used
 * throughout the engine. Each entry carries display metadata only.
 *
 * @type {ReadonlyArray<Readonly<{
 *   id: string,
 *   name: string,
 *   colorName: string,
 *   hex: string,
 *   dark: string,
 *   accent: string,
 *   eyes: number
 * }>>}
 */
export const SPECIES = deepFreeze([
  { id: 'zog', name: 'Zog', colorName: 'Lime', hex: '#7ef29d', dark: '#17683a', accent: '#dcffe8', eyes: 2 },
  { id: 'blip', name: 'Blip', colorName: 'Sky', hex: '#62c7ff', dark: '#145a94', accent: '#e0f5ff', eyes: 1 },
  { id: 'zap', name: 'Zap', colorName: 'Sun', hex: '#ffd166', dark: '#966006', accent: '#fff5d6', eyes: 3 },
  { id: 'gloop', name: 'Gloop', colorName: 'Coral', hex: '#ff7c95', dark: '#9e2142', accent: '#ffe2e9', eyes: 2 },
  { id: 'zarn', name: 'Zarn', colorName: 'Grape', hex: '#b790ff', dark: '#52279c', accent: '#eee3ff', eyes: 1 },
  { id: 'pox', name: 'Pox', colorName: 'Tangerine', hex: '#ffa25e', dark: '#9d470d', accent: '#ffe9d6', eyes: 3 },
]);
