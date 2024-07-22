/**
 * Small pure formatting helpers shared by HUD cards, overlays and the
 * controller announcements.
 */

import { streakMultiplier } from '../game/index.js';

/** Default helper text shown in the live region before any announcement. */
export const DEFAULT_STATUS_MESSAGE = 'Pick a species to charge the homing beam. Rescue every alien before the fuel runs out.';

/**
 * Formats the swarm streak as a display multiplier such as `×3`.
 *
 * Delegates clamping to the engine's `streakMultiplier` so the HUD can
 * never drift from the scoring rules.
 *
 * @param {number} streak Swarm streak length.
 * @returns {string} Display text with the multiplication sign.
 */
export function formatMultiplier(streak) {
  return `×${streakMultiplier(streak)}`;
}

/**
 * Computes a clamped integer percentage for progress bars.
 *
 * @param {number} part Completed portion.
 * @param {number} total Whole amount.
 * @returns {number} Integer percentage in 0..100.
 */
export function progressPercent(part, total) {
  if (typeof part !== 'number' || !Number.isFinite(part)) {
    return 0;
  }
  if (typeof total !== 'number' || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const ratio = (Math.max(0, part) / total) * 100;
  return Math.max(0, Math.min(100, Math.round(ratio)));
}

/**
 * Normalises a star count into an integer between 0 and 3.
 *
 * @param {unknown} stars Raw star count.
 * @returns {number} Integer stars in 0..3.
 */
export function normalizeStars(stars) {
  if (typeof stars !== 'number' || !Number.isFinite(stars)) {
    return 0;
  }
  return Math.max(0, Math.min(3, Math.floor(stars)));
}

/**
 * Builds the accessible label used by star ratings.
 *
 * @param {unknown} stars Raw star count.
 * @returns {string} Label such as `2 out of 3 stars`.
 */
export function starsLabel(stars) {
  return `${normalizeStars(stars)} out of 3 stars`;
}

/**
 * Builds the mission intro announcement used after starting a level.
 *
 * @param {{ level?: number, levelName?: string } | null | undefined} game Engine state.
 * @returns {string} Announcement sentence.
 */
export function missionIntroMessage(game) {
  const level = game && Number.isFinite(game.level) ? game.level : 1;
  const name = game && typeof game.levelName === 'string' && game.levelName.length > 0
    ? game.levelName
    : `Level ${level}`;
  return `Mission ${level}: ${name}. Charge the homing beam to rescue every alien before the fuel runs out.`;
}

/**
 * Chooses a singular or plural noun form for small counts.
 *
 * @param {number} count Item count.
 * @param {string} singular Singular noun.
 * @param {string} [plural] Plural noun; defaults to `singular + 's'`.
 * @returns {string} Matching noun form.
 */
export function pluralize(count, singular, plural) {
  const word = count === 1 ? singular : (plural || `${singular}s`);
  return `${count} ${word}`;
}
