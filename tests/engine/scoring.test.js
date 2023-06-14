import { describe, expect, it } from 'vitest';
import { nextStreak, scoreCapture, streakMultiplier } from '../../src/game/scoring.js';

describe('streakMultiplier', () => {
  it('maps streak lengths to multipliers capped at five', () => {
    expect(streakMultiplier(0)).toBe(1);
    expect(streakMultiplier(1)).toBe(2);
    expect(streakMultiplier(2)).toBe(3);
    expect(streakMultiplier(3)).toBe(4);
    expect(streakMultiplier(4)).toBe(5);
    expect(streakMultiplier(5)).toBe(5);
    expect(streakMultiplier(50)).toBe(5);
  });

  it('floors fractional streaks and clamps negative streaks to zero', () => {
    expect(streakMultiplier(0.9)).toBe(1);
    expect(streakMultiplier(1.1)).toBe(2);
    expect(streakMultiplier(3.99)).toBe(4);
    expect(streakMultiplier(4.1)).toBe(5);
    expect(streakMultiplier(-1)).toBe(1);
    expect(streakMultiplier(-100)).toBe(1);
  });

  it('treats non-numeric or non-finite input as zero', () => {
    for (const invalid of [NaN, Infinity, -Infinity, undefined, null, '3', {}, []]) {
      expect(streakMultiplier(invalid)).toBe(1);
    }
  });
});

describe('nextStreak', () => {
  it('grows the streak for swarm captures of two or more', () => {
    expect(nextStreak(0, 2)).toBe(1);
    expect(nextStreak(1, 2)).toBe(2);
    expect(nextStreak(2, 3)).toBe(3);
    expect(nextStreak(3, 5)).toBe(4);
    expect(nextStreak(4, 2)).toBe(5);
    expect(nextStreak(10, 2)).toBe(11);
  });

  it('resets the streak on a single capture or zero captures', () => {
    expect(nextStreak(0, 1)).toBe(0);
    expect(nextStreak(4, 1)).toBe(0);
    expect(nextStreak(3, 0)).toBe(0);
    expect(nextStreak(3, -2)).toBe(0);
    expect(nextStreak(2, undefined)).toBe(0);
  });

  it('sanitises the previous streak before extending it', () => {
    expect(nextStreak(NaN, 2)).toBe(1);
    expect(nextStreak(undefined, 2)).toBe(1);
    expect(nextStreak(Infinity, 2)).toBe(1);
    expect(nextStreak(-3, 2)).toBe(1);
    expect(nextStreak(2.9, 2)).toBe(3);
    expect(nextStreak('2', 2)).toBe(1);
  });

  it('models the 0 to 1 to 2 progression and reset cycle', () => {
    let streak = 0;
    streak = nextStreak(streak, 2);
    expect(streak).toBe(1);
    streak = nextStreak(streak, 4);
    expect(streak).toBe(2);
    streak = nextStreak(streak, 1);
    expect(streak).toBe(0);
    streak = nextStreak(streak, 3);
    expect(streak).toBe(1);
  });
});

describe('scoreCapture', () => {
  it('returns zero for non-positive or invalid capture counts', () => {
    for (const invalid of [0, -1, -5, NaN, Infinity, -Infinity, undefined, null, '2']) {
      expect(scoreCapture(invalid, 0)).toBe(0);
      expect(scoreCapture(invalid, 4)).toBe(0);
    }
  });

  it('awards ten points for the first alien and five extra per swarm alien', () => {
    expect(scoreCapture(1, 0)).toBe(10);
    expect(scoreCapture(2, 0)).toBe(25);
    expect(scoreCapture(3, 0)).toBe(40);
    expect(scoreCapture(4, 0)).toBe(55);
    expect(scoreCapture(5, 0)).toBe(70);
    expect(scoreCapture(10, 0)).toBe(145);
  });

  it('applies the multiplier for the streak after the move', () => {
    expect(scoreCapture(3, 1)).toBe(80);
    expect(scoreCapture(3, 2)).toBe(120);
    expect(scoreCapture(3, 3)).toBe(160);
    expect(scoreCapture(3, 4)).toBe(200);
    expect(scoreCapture(3, 9)).toBe(200);
    expect(scoreCapture(2, 1)).toBe(50);
    expect(scoreCapture(2, 5)).toBe(125);
  });

  it('defaults streakAfter to zero when omitted', () => {
    expect(scoreCapture(1)).toBe(10);
    expect(scoreCapture(3)).toBe(40);
    expect(scoreCapture(4, undefined)).toBe(55);
  });

  it('uses the multiplier even for a lone capture when given a streak', () => {
    expect(scoreCapture(1, 1)).toBe(20);
    expect(scoreCapture(1, 2)).toBe(30);
    expect(scoreCapture(1, 4)).toBe(50);
    expect(scoreCapture(1, 10)).toBe(50);
    expect(scoreCapture(1, -3)).toBe(10);
  });

  it('rounds fractional results from fractional counts', () => {
    expect(scoreCapture(1.5, 0)).toBe(18);
    expect(scoreCapture(2.5, 0)).toBe(33);
  });
});
