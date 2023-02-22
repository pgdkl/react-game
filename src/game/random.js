/**
 * Deterministic pseudo-random helpers.
 *
 * The engine never calls Math.random: every random value comes from an
 * explicit uint32 state passed in and returned back to the caller.
 */

/** LCG multiplier (Numerical Recipes). */
const LCG_MULTIPLIER = 1664525;

/** LCG increment (Numerical Recipes). */
const LCG_INCREMENT = 1013904223;

/** Number of distinct values produced by a uint32 generator. */
const UINT32_RANGE = 4294967296;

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
