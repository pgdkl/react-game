/**
 * Species display helpers bridging engine metadata and CSS custom
 * properties used by alien avatars, palette buttons and beam badges.
 */

import { SPECIES } from '../game/index.js';

/**
 * Resolves a species entry from an index or an existing entry.
 *
 * @param {number | object | null | undefined} species Species index or entry.
 * @returns {{ id: string, name: string, colorName: string, hex: string, dark: string, accent: string, eyes: number }} Species entry.
 */
export function getSpecies(species) {
  if (typeof species === 'number' && Number.isInteger(species) && species >= 0 && species < SPECIES.length) {
    return SPECIES[species];
  }
  if (species && typeof species === 'object' && typeof species.hex === 'string' && typeof species.name === 'string') {
    return species;
  }
  return SPECIES[0];
}

/**
 * Builds the inline CSS custom properties for a species colour theme.
 *
 * @param {number | object} species Species index or entry.
 * @param {object} [extra] Optional additional style properties.
 * @returns {object} Style object with `--species-*` custom properties.
 */
export function speciesStyle(species, extra = {}) {
  const entry = getSpecies(species);
  const base = {
    '--species-hex': entry.hex,
    '--species-dark': entry.dark,
    '--species-accent': entry.accent,
  };
  return extra && typeof extra === 'object' ? { ...base, ...extra } : base;
}

/**
 * Builds the inline CSS custom properties for the active beam badge.
 *
 * @param {number | object} species Species index or entry.
 * @returns {{ '--beam-hex': string, '--beam-dark': string }} Beam style variables.
 */
export function beamStyle(species) {
  const entry = getSpecies(species);
  return {
    '--beam-hex': entry.hex,
    '--beam-dark': entry.dark,
  };
}

/**
 * Formats an eye count for the species legend.
 *
 * @param {unknown} eyes Raw eye count.
 * @returns {string} Human label such as `3 eyes`.
 */
export function eyesLabel(eyes) {
  const count = typeof eyes === 'number' && Number.isFinite(eyes) ? Math.max(1, Math.floor(eyes)) : 1;
  return `${count} eye${count === 1 ? '' : 's'}`;
}
