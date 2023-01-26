import { describe, expect, it } from 'vitest';
import {
  BASE_POINTS_PER_ALIEN,
  COLS,
  DEFAULT_SEED,
  FUEL_BONUS_PER_MOVE,
  MAX_MULTIPLIER,
  MAX_SPECIES,
  MIN_SPECIES,
  ROWS,
  SPECIES,
  STORAGE_KEY,
  SWARM_BONUS_PER_EXTRA,
  SWARM_MIN,
  THREE_STAR_RATIO,
  TWO_STAR_RATIO,
} from '../../src/game/constants.js';

describe('engine constants', () => {
  it('exposes the documented board, seed and storage values', () => {
    expect(ROWS).toBe(9);
    expect(COLS).toBe(9);
    expect(DEFAULT_SEED).toBe(2654435761);
    expect(STORAGE_KEY).toBe('aliensGoHome.progress.v1');
  });

  it('exposes the documented scoring values', () => {
    expect(MAX_MULTIPLIER).toBe(5);
    expect(SWARM_MIN).toBe(2);
    expect(BASE_POINTS_PER_ALIEN).toBe(10);
    expect(SWARM_BONUS_PER_EXTRA).toBe(5);
    expect(FUEL_BONUS_PER_MOVE).toBe(25);
    expect(THREE_STAR_RATIO).toBe(0.35);
    expect(TWO_STAR_RATIO).toBe(0.15);
  });

  it('exposes the documented species limits', () => {
    expect(MIN_SPECIES).toBe(3);
    expect(MAX_SPECIES).toBe(6);
  });
});

describe('SPECIES roster', () => {
  it('contains exactly the six documented species in order', () => {
    expect(Array.isArray(SPECIES)).toBe(true);
    expect(SPECIES).toHaveLength(6);
    expect(SPECIES.map((species) => ({ ...species }))).toEqual([
      { id: 'zog', name: 'Zog', colorName: 'Lime', hex: '#7ef29d', dark: '#17683a', accent: '#dcffe8', eyes: 2 },
      { id: 'blip', name: 'Blip', colorName: 'Sky', hex: '#62c7ff', dark: '#145a94', accent: '#e0f5ff', eyes: 1 },
      { id: 'zap', name: 'Zap', colorName: 'Sun', hex: '#ffd166', dark: '#966006', accent: '#fff5d6', eyes: 3 },
      { id: 'gloop', name: 'Gloop', colorName: 'Coral', hex: '#ff7c95', dark: '#9e2142', accent: '#ffe2e9', eyes: 2 },
      { id: 'zarn', name: 'Zarn', colorName: 'Grape', hex: '#b790ff', dark: '#52279c', accent: '#eee3ff', eyes: 1 },
      { id: 'pox', name: 'Pox', colorName: 'Tangerine', hex: '#ffa25e', dark: '#9d470d', accent: '#ffe9d6', eyes: 3 },
    ]);
  });

  it('uses unique identifiers, names, colour names and hex colours', () => {
    const ids = SPECIES.map((species) => species.id);
    const names = SPECIES.map((species) => species.name);
    const colorNames = SPECIES.map((species) => species.colorName);
    const hexes = SPECIES.map((species) => species.hex);
    expect(new Set(ids).size).toBe(6);
    expect(new Set(names).size).toBe(6);
    expect(new Set(colorNames).size).toBe(6);
    expect(new Set(hexes).size).toBe(6);
  });

  it('gives every species 1 to 3 eyes and complete colour metadata', () => {
    for (const species of SPECIES) {
      expect(Number.isInteger(species.eyes)).toBe(true);
      expect(species.eyes).toBeGreaterThanOrEqual(1);
      expect(species.eyes).toBeLessThanOrEqual(3);
      for (const key of ['hex', 'dark', 'accent']) {
        expect(species[key]).toMatch(/^#[0-9a-f]{6}$/);
      }
      expect(species.name.length).toBeGreaterThan(0);
      expect(species.colorName.length).toBeGreaterThan(0);
    }
  });

  it('is deeply frozen so callers cannot corrupt the roster', () => {
    expect(Object.isFrozen(SPECIES)).toBe(true);
    for (const species of SPECIES) {
      expect(Object.isFrozen(species)).toBe(true);
    }
    expect(() => {
      SPECIES[0].name = 'Mutated';
    }).toThrow(TypeError);
    expect(() => {
      SPECIES.push({ id: 'nope' });
    }).toThrow(TypeError);
    expect(SPECIES[0].name).toBe('Zog');
  });
});
