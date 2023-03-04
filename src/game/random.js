/**
 * Deterministic pseudo-random helpers.
 *
 * The engine never calls Math.random: every random value comes from an
 * explicit uint32 state passed in and returned back to the caller.
 */

import { DEFAULT_SEED } from './constants.js';

/** FNV-1a 32-bit offset basis. */
const FNV_OFFSET = 2166136261;

/** FNV-1a 32-bit prime. */
const FNV_PRIME = 16777619;

/** Distinct FNV offset basis used when deriving seeds. */
const DERIVE_OFFSET = (FNV_OFFSET ^ 0x9e3779b9) >>> 0;

/** LCG multiplier (Numerical Recipes). */
const LCG_MULTIPLIER = 1664525;

/** LCG increment (Numerical Recipes). */
const LCG_INCREMENT = 1013904223;

/** Number of distinct values produced by a uint32 generator. */
const UINT32_RANGE = 4294967296;

/**
 * Computes the FNV-1a 32-bit hash of a string of UTF-16 code units.
 *
 * @param {string} text Input text.
 * @param {number} [offset=FNV_OFFSET] Hash offset basis.
 * @returns {number} Unsigned 32-bit hash.
 */
function fnv1a(text, offset = FNV_OFFSET) {
  let hash = offset >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Converts a single seed candidate into a uint32 value, or 0 when the
 * candidate is not a usable seed.
 *
 * @param {unknown} seed Raw seed candidate.
 * @returns {number} Non-zero uint32 when usable, otherwise 0.
 */
function seedCandidate(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return Math.abs(Math.trunc(seed)) >>> 0;
  }
  if (typeof seed === 'string' && seed.length > 0) {
    return fnv1a(seed);
  }
  return 0;
}

/**
 * Normalises any seed-like value into a non-zero uint32.
 *
 * - Finite numbers: `Math.abs(Math.trunc(seed)) >>> 0`.
 * - Strings: FNV-1a hash of their code units.
 * - Anything else (or a zero result): the normalised fallback is used.
 * - A zero fallback also resolves to {@link DEFAULT_SEED}.
 *
 * @param {unknown} seed Raw seed value.
 * @param {unknown} [fallback=DEFAULT_SEED] Value used when `seed` yields zero.
 * @returns {number} Non-zero uint32 seed.
 */
export function normalizeSeed(seed, fallback = DEFAULT_SEED) {
  const primary = seedCandidate(seed);
  if (primary !== 0) {
    return primary;
  }
  const secondary = seedCandidate(fallback);
  if (secondary !== 0) {
    return secondary;
  }
  return DEFAULT_SEED;
}

/**
 * Murmur3-style 32-bit finaliser used to avalanche derived seeds.
 *
 * @param {number} value Unsigned 32-bit input.
 * @returns {number} Unsigned 32-bit mixed output.
 */
function avalanche32(value) {
  let hash = value >>> 0;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  return hash >>> 0;
}

/**
 * Derives a deterministic non-zero uint32 seed from arbitrary parts.
 *
 * Parts are stringified, joined with `|` and hashed with FNV-1a using a
 * distinct offset basis, then avalanched. The result is never zero.
 *
 * @param {...unknown} parts Seed components (strings, numbers, etc.).
 * @returns {number} Non-zero uint32 derived seed.
 */
export function deriveSeed(...parts) {
  const text = parts.map((part) => String(part)).join('|');
  const mixed = avalanche32(fnv1a(text, DERIVE_OFFSET));
  return mixed === 0 ? DEFAULT_SEED : mixed;
}

/**
 * Coerces any value into a uint32 seed/state. Finite numbers wrap modulo
 * 2^32 (fractions truncate), everything else becomes 0.
 *
 * @param {unknown} value Raw state candidate.
 * @returns {number} Integer in the range 0..4294967295.
 */
export function normalizeRngState(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return value >>> 0;
}

/**
 * Advances the linear congruential generator by one step.
 *
 * `next = (state * 1664525 + 1013904223) >>> 0`
 * `value = next / 4294967296`
 *
 * @param {number} state Current uint32 generator state.
 * @returns {{ value: number, state: number }} Uniform value in [0, 1) and next state.
 */
export function nextRandom(state) {
  const current = normalizeRngState(state);
  const next = (current * LCG_MULTIPLIER + LCG_INCREMENT) >>> 0;
  return { value: next / UINT32_RANGE, state: next };
}

/**
 * Draws an integer in the range 0..max-1 from the generator.
 *
 * Invalid bounds (non-finite, zero or negative) do not advance the
 * generator and return value 0 together with the normalised state.
 *
 * @param {number} state Current uint32 generator state.
 * @param {number} max Exclusive upper bound.
 * @returns {{ value: number, state: number }} Drawn integer and next state.
 */
export function randomInt(state, max) {
  const current = normalizeRngState(state);
  if (typeof max !== 'number' || !Number.isFinite(max)) {
    return { value: 0, state: current };
  }
  const bound = Math.floor(max);
  if (bound <= 0) {
    return { value: 0, state: current };
  }
  const { value, state: nextState } = nextRandom(current);
  const drawn = Math.floor(value * bound);
  return { value: Math.min(bound - 1, drawn), state: nextState };
}
