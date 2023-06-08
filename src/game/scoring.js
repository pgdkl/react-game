/**
 * Scoring, swarm streak, fuel bonus and star rating rules.
 *
 * All helpers are pure, defensive about invalid numeric input and depend
 * only on the shared constants.
 */

import {
  BASE_POINTS_PER_ALIEN,
  FUEL_BONUS_PER_MOVE,
  MAX_MULTIPLIER,
  SWARM_BONUS_PER_EXTRA,
  SWARM_MIN,
  THREE_STAR_RATIO,
  TWO_STAR_RATIO,
} from './constants.js';

/**
 * Returns a finite number or the fallback when the value is not a finite
 * number.
 *
 * @param {unknown} value Candidate number.
 * @param {number} [fallback=0] Value used for invalid input.
 * @returns {number} Finite number.
 */
function finiteOr(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * Converts a swarm streak into its score multiplier.
 *
 * `multiplier = min(1 + max(0, floor(streak)), MAX_MULTIPLIER)` with
 * non-finite input treated as 0.
 *
 * @param {number} streak Swarm streak length.
 * @returns {number} Multiplier between 1 and MAX_MULTIPLIER.
 */
export function streakMultiplier(streak) {
  const safe = Math.max(0, Math.floor(finiteOr(streak, 0)));
  return Math.min(1 + safe, MAX_MULTIPLIER);
}

/**
 * Computes the swarm streak after a move.
 *
 * Capturing at least SWARM_MIN aliens extends the streak; capturing
 * exactly one (or anything below the swarm threshold) resets it to 0.
 *
 * @param {number} prevStreak Streak before the move.
 * @param {number} capturedCount Aliens captured by the move.
 * @returns {number} Streak after the move.
 */
export function nextStreak(prevStreak, capturedCount) {
  if (capturedCount >= SWARM_MIN) {
    return Math.max(0, Math.floor(finiteOr(prevStreak, 0))) + 1;
  }
  return 0;
}

/**
 * Scores a single capture move.
 *
 * `round((count * 10 + max(0, count - 1) * 5) * multiplier)` where
 * `multiplier = streakMultiplier(streakAfter)`. Non-finite or
 * non-positive counts score 0.
 *
 * @param {number} count Number of aliens captured by the move.
 * @param {number} [streakAfter=0] Swarm streak after the move.
 * @returns {number} Points awarded for the capture (before fuel bonus).
 */
export function scoreCapture(count, streakAfter = 0) {
  const safeCount = finiteOr(count, 0);
  if (safeCount <= 0) {
    return 0;
  }
  const base = safeCount * BASE_POINTS_PER_ALIEN + Math.max(0, safeCount - 1) * SWARM_BONUS_PER_EXTRA;
  return Math.round(base * streakMultiplier(streakAfter));
}

/**
 * Points awarded for unused fuel when a mission is won.
 *
 * `max(0, floor(movesLeft)) * 25` with non-finite input treated as 0.
 *
 * @param {number} movesLeft Fuel remaining after the winning move.
 * @returns {number} Fuel bonus points.
 */
export function fuelBonus(movesLeft) {
  const left = Math.max(0, Math.floor(finiteOr(movesLeft, 0)));
  return left * FUEL_BONUS_PER_MOVE;
}

/**
 * Star rating earned for a won mission based on remaining fuel.
 *
 * - 3 stars: `movesLeft >= ceil(totalMoves * 0.35)`
 * - 2 stars: `movesLeft >= max(1, ceil(totalMoves * 0.15))`
 * - otherwise 1 star (also the fallback for invalid totalMoves).
 *
 * Unused moves are floored before comparison and the result is clamped
 * to 1..3.
 *
 * @param {number} movesLeft Fuel remaining after the winning move.
 * @param {number} totalMoves Total fuel the level started with.
 * @returns {number} Star count between 1 and 3.
 */
export function starsForMoves(movesLeft, totalMoves) {
  const total = finiteOr(totalMoves, 0);
  if (total <= 0) {
    return 1;
  }
  const left = Math.floor(finiteOr(movesLeft, 0));
  const threeStarThreshold = Math.ceil(total * THREE_STAR_RATIO);
  const twoStarThreshold = Math.max(1, Math.ceil(total * TWO_STAR_RATIO));
  let stars = 1;
  if (left >= threeStarThreshold) {
    stars = 3;
  } else if (left >= twoStarThreshold) {
    stars = 2;
  }
  return Math.min(3, Math.max(1, stars));
}
