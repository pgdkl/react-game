import { describe, expect, it } from 'vitest';
import {
  nextRandom,
  normalizeRngState,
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
