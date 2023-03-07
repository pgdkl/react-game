import { describe, expect, it } from 'vitest';
import { DEFAULT_SEED } from '../../src/game/constants.js';
import {
  deriveSeed,
  nextRandom,
  normalizeRngState,
  normalizeSeed,
  randomInt,
} from '../../src/game/random.js';

const UINT32_RANGE = 4294967296;

describe('normalizeRngState', () => {
  it('coerces finite numbers into uint32 values', () => {
    expect(normalizeRngState(0)).toBe(0);
    expect(normalizeRngState(42)).toBe(42);
    expect(normalizeRngState(4294967295)).toBe(4294967295);
    expect(normalizeRngState(4294967296)).toBe(0);
    expect(normalizeRngState(4294967297)).toBe(1);
    expect(normalizeRngState(-1)).toBe(4294967295);
    expect(normalizeRngState(12.9)).toBe(12);
  });

  it('maps non-finite and non-numeric input to zero', () => {
    expect(normalizeRngState(NaN)).toBe(0);
    expect(normalizeRngState(Infinity)).toBe(0);
    expect(normalizeRngState(-Infinity)).toBe(0);
    expect(normalizeRngState(undefined)).toBe(0);
    expect(normalizeRngState(null)).toBe(0);
    expect(normalizeRngState('42')).toBe(0);
    expect(normalizeRngState({})).toBe(0);
  });
});

describe('nextRandom', () => {
  it('matches known LCG vectors', () => {
    expect(nextRandom(0)).toEqual({ value: 1013904223 / UINT32_RANGE, state: 1013904223 });
    expect(nextRandom(1)).toEqual({ value: 1015568748 / UINT32_RANGE, state: 1015568748 });
    expect(nextRandom(42)).toEqual({ value: 1083814273 / UINT32_RANGE, state: 1083814273 });
    expect(nextRandom(2654435761)).toEqual({ value: 1107666780 / UINT32_RANGE, state: 1107666780 });
    expect(nextRandom(0xdeadbeef)).toEqual({ value: 1789648770 / UINT32_RANGE, state: 1789648770 });
  });

  it('produces a deterministic sequence from a seed', () => {
    let state = 1;
    const states = [];
    for (let i = 0; i < 5; i += 1) {
      const result = nextRandom(state);
      expect(result.value).toBe(result.state / UINT32_RANGE);
      states.push(result.state);
      state = result.state;
    }
    expect(states).toEqual([1015568748, 1586005467, 2165703038, 3027450565, 217083232]);
  });

  it('keeps values inside [0, 1) and states inside uint32 range', () => {
    let state = 123456789;
    for (let i = 0; i < 200; i += 1) {
      const result = nextRandom(state);
      expect(Number.isInteger(result.state)).toBe(true);
      expect(result.state).toBeGreaterThanOrEqual(0);
      expect(result.state).toBeLessThanOrEqual(4294967295);
      expect(result.value).toBeGreaterThanOrEqual(0);
      expect(result.value).toBeLessThan(1);
      state = result.state;
    }
  });

  it('wraps modulo 2^32 when the multiplication overflows', () => {
    const max = nextRandom(4294967295);
    expect(max.state).toBe(1012239698);
    expect(nextRandom(4294967296 + 7)).toEqual(nextRandom(7));
  });

  it('normalises non-finite states before stepping', () => {
    const fromZero = nextRandom(0);
    expect(nextRandom(NaN)).toEqual(fromZero);
    expect(nextRandom(Infinity)).toEqual(fromZero);
    expect(nextRandom(undefined)).toEqual(fromZero);
    expect(nextRandom(-Infinity)).toEqual(fromZero);
  });

  it('does not mutate its input', () => {
    const holder = { state: 99 };
    nextRandom(holder.state);
    expect(holder.state).toBe(99);
  });
});

describe('randomInt', () => {
  it('returns integers within 0..max-1 and advances the state', () => {
    let state = 7;
    for (const max of [1, 2, 3, 6, 10, 100]) {
      for (let i = 0; i < 50; i += 1) {
        const result = randomInt(state, max);
        expect(Number.isInteger(result.value)).toBe(true);
        expect(result.value).toBeGreaterThanOrEqual(0);
        expect(result.value).toBeLessThan(max);
        expect(result.state).not.toBe(state);
        state = result.state;
      }
    }
  });

  it('derives its value from the next LCG step', () => {
    const step = nextRandom(42);
    expect(randomInt(42, 6)).toEqual({ value: Math.floor(step.value * 6), state: step.state });
    expect(randomInt(42, 1).value).toBe(0);
  });

  it('floors fractional upper bounds', () => {
    const step = nextRandom(12345);
    expect(randomInt(12345, 4.9)).toEqual({ value: Math.floor(step.value * 4), state: step.state });
  });

  it('returns zero and the normalised state for invalid bounds', () => {
    expect(randomInt(42, 0)).toEqual({ value: 0, state: 42 });
    expect(randomInt(42, -3)).toEqual({ value: 0, state: 42 });
    expect(randomInt(42, NaN)).toEqual({ value: 0, state: 42 });
    expect(randomInt(42, Infinity)).toEqual({ value: 0, state: 42 });
    expect(randomInt(42, undefined)).toEqual({ value: 0, state: 42 });
    expect(randomInt(42, '6')).toEqual({ value: 0, state: 42 });
    expect(randomInt(42, 0.5)).toEqual({ value: 0, state: 42 });
    expect(randomInt(NaN, -1)).toEqual({ value: 0, state: 0 });
    expect(randomInt(-1, 0)).toEqual({ value: 0, state: 4294967295 });
  });

  it('never returns max even for edge values', () => {
    for (let state = 0; state < 500; state += 1) {
      const result = randomInt(state, 5);
      expect(result.value).toBeLessThan(5);
    }
  });
});

describe('normalizeSeed', () => {
  it('normalises finite numbers to non-zero uint32 values', () => {
    expect(normalizeSeed(1)).toBe(1);
    expect(normalizeSeed(42)).toBe(42);
    expect(normalizeSeed(42.9)).toBe(42);
    expect(normalizeSeed(-42)).toBe(42);
    expect(normalizeSeed(-42.9)).toBe(42);
    expect(normalizeSeed(4294967296 + 5)).toBe(5);
    expect(normalizeSeed(4294967295)).toBe(4294967295);
    expect(normalizeSeed(Number.MAX_SAFE_INTEGER)).toBe(4294967295);
  });

  it('hashes non-empty strings with FNV-1a', () => {
    expect(normalizeSeed('aliens')).toBe(3958569709);
    expect(normalizeSeed('seed')).toBe(1346747564);
    expect(normalizeSeed('First Contact')).toBe(748488261);
    expect(normalizeSeed('hello world')).toBe(3582672807);
    expect(normalizeSeed('0')).toBe(890022063);
    expect(normalizeSeed('0')).not.toBe(normalizeSeed(0));
  });

  it('never returns zero and falls back for unusable seeds', () => {
    const unusable = [0, -0, NaN, Infinity, -Infinity, '', null, undefined, true, false, {}, [], () => {}];
    for (const seed of unusable) {
      expect(normalizeSeed(seed)).toBe(DEFAULT_SEED);
    }
    expect(normalizeSeed('')).toBe(DEFAULT_SEED);
  });

  it('normalises the fallback before using it', () => {
    expect(normalizeSeed(0, 77)).toBe(77);
    expect(normalizeSeed(0, -77)).toBe(77);
    expect(normalizeSeed('', 'aliens')).toBe(3958569709);
    expect(normalizeSeed(null, 4294967296 + 9)).toBe(9);
    expect(normalizeSeed(0, 0)).toBe(DEFAULT_SEED);
    expect(normalizeSeed(NaN, '')).toBe(DEFAULT_SEED);
    expect(normalizeSeed(undefined, false)).toBe(DEFAULT_SEED);
  });

  it('is deterministic and always fits in a uint32', () => {
    for (const seed of [0, 1, -1, 12345, 987654321, 'abc', 'Zog', '123', null, {}]) {
      const first = normalizeSeed(seed);
      const second = normalizeSeed(seed);
      expect(first).toBe(second);
      expect(Number.isInteger(first)).toBe(true);
      expect(first).toBeGreaterThan(0);
      expect(first).toBeLessThanOrEqual(4294967295);
    }
  });
});

describe('deriveSeed', () => {
  it('matches known derived seed vectors', () => {
    expect(deriveSeed()).toBe(1243704369);
    expect(deriveSeed('procedural', 13, 1)).toBe(621768887);
    expect(deriveSeed('next', 42, 2)).toBe(3095211161);
    expect(deriveSeed('procedural', 13, normalizeSeed(0))).toBe(1210931130);
    expect(deriveSeed('seed', 1)).toBe(1528194700);
    expect(deriveSeed('seed', 2)).toBe(4260213926);
  });

  it('is deterministic and never returns zero', () => {
    const cases = [
      [],
      ['next', 1, 2],
      ['procedural', 13, 2654435761],
      ['a', 'b', 'c', 0, null, undefined, false],
    ];
    for (const parts of cases) {
      const first = deriveSeed(...parts);
      expect(first).toBe(deriveSeed(...parts));
      expect(Number.isInteger(first)).toBe(true);
      expect(first).toBeGreaterThan(0);
      expect(first).toBeLessThanOrEqual(4294967295);
    }
  });

  it('varies with the parts and their order', () => {
    const seeds = new Set([
      deriveSeed('next', 1, 2),
      deriveSeed('next', 2, 1),
      deriveSeed('next', 1, 3),
      deriveSeed('procedural', 13, 1),
      deriveSeed('procedural', 14, 1),
      deriveSeed('procedural', 13, 2),
    ]);
    expect(seeds.size).toBe(6);
    expect(deriveSeed('a', 'b')).not.toBe(deriveSeed('ab'));
  });

  it('stringifies parts and joins them with a pipe', () => {
    expect(deriveSeed('a', 'b')).toBe(deriveSeed('a|b'));
    expect(deriveSeed(13, 1)).toBe(deriveSeed('13', '1'));
    expect(deriveSeed('a', 'b')).toBe(2688485071);
  });
});
