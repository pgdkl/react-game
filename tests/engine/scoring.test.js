import { describe, expect, it } from 'vitest';
import {
  fuelBonus,
  nextStreak,
  scoreCapture,
  starsForMoves,
  streakMultiplier,
} from '../../src/game/scoring.js';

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

describe('fuelBonus', () => {
  it('awards 25 points per unused fuel unit', () => {
    expect(fuelBonus(0)).toBe(0);
    expect(fuelBonus(1)).toBe(25);
    expect(fuelBonus(4)).toBe(100);
    expect(fuelBonus(10)).toBe(250);
    expect(fuelBonus(16)).toBe(400);
  });

  it('floors fractional fuel and clamps negative or invalid values to zero', () => {
    expect(fuelBonus(3.9)).toBe(75);
    expect(fuelBonus(0.5)).toBe(0);
    expect(fuelBonus(-1)).toBe(0);
    expect(fuelBonus(-0.5)).toBe(0);
    for (const invalid of [NaN, Infinity, -Infinity, undefined, null, '4', {}]) {
      expect(fuelBonus(invalid)).toBe(0);
    }
  });
});

describe('starsForMoves', () => {
  it('uses ceil(35%) for three stars and ceil(15%) for two stars', () => {
    // 20 fuel: three stars at 7 left, two stars at 3 left.
    expect(starsForMoves(20, 20)).toBe(3);
    expect(starsForMoves(7, 20)).toBe(3);
    expect(starsForMoves(6, 20)).toBe(2);
    expect(starsForMoves(3, 20)).toBe(2);
    expect(starsForMoves(2, 20)).toBe(1);
    expect(starsForMoves(0, 20)).toBe(1);
  });

  it('rounds fractional thresholds up', () => {
    // 9 fuel: 35% = 3.15 -> 4; 15% = 1.35 -> 2.
    expect(starsForMoves(4, 9)).toBe(3);
    expect(starsForMoves(3, 9)).toBe(2);
    expect(starsForMoves(2, 9)).toBe(2);
    expect(starsForMoves(1, 9)).toBe(1);
    // 10 fuel: 35% = 3.5 -> 4; 15% = 1.5 -> 2.
    expect(starsForMoves(4, 10)).toBe(3);
    expect(starsForMoves(3, 10)).toBe(2);
    expect(starsForMoves(2, 10)).toBe(2);
    expect(starsForMoves(1, 10)).toBe(1);
    // 100 fuel: 35 -> 3 stars, 15 -> 2 stars.
    expect(starsForMoves(35, 100)).toBe(3);
    expect(starsForMoves(34, 100)).toBe(2);
    expect(starsForMoves(15, 100)).toBe(2);
    expect(starsForMoves(14, 100)).toBe(1);
  });

  it('enforces a minimum two-star threshold of one move', () => {
    // 3 fuel: 35% = 1.05 -> 2; 15% = 0.45 -> ceil 1, max(1, 1) = 1.
    expect(starsForMoves(2, 3)).toBe(3);
    expect(starsForMoves(1, 3)).toBe(2);
    expect(starsForMoves(0, 3)).toBe(1);
    // 5 fuel: thresholds 2 and 1.
    expect(starsForMoves(2, 5)).toBe(3);
    expect(starsForMoves(1, 5)).toBe(2);
    expect(starsForMoves(0, 5)).toBe(1);
  });

  it('never awards more than three stars or fewer than one', () => {
    expect(starsForMoves(1, 1)).toBe(3);
    expect(starsForMoves(0, 1)).toBe(1);
    expect(starsForMoves(1, 2)).toBe(3);
    expect(starsForMoves(1000, 12)).toBe(3);
    expect(starsForMoves(-50, 12)).toBe(1);
    for (const total of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 30]) {
      for (let left = -2; left <= total + 2; left += 1) {
        const stars = starsForMoves(left, total);
        expect([1, 2, 3]).toContain(stars);
      }
    }
  });

  it('is monotonic in remaining fuel', () => {
    for (const total of [3, 6, 9, 12, 20, 33]) {
      let previous = 1;
      for (let left = 0; left <= total; left += 1) {
        const stars = starsForMoves(left, total);
        expect(stars).toBeGreaterThanOrEqual(previous);
        previous = stars;
      }
      expect(previous).toBe(3);
    }
  });

  it('returns one star for invalid totals or non-finite remaining fuel', () => {
    for (const total of [0, -1, -20, NaN, Infinity, -Infinity, undefined, null, '10']) {
      expect(starsForMoves(100, total)).toBe(1);
    }
    for (const left of [NaN, Infinity, -Infinity, undefined, null, '5']) {
      expect(starsForMoves(left, 12)).toBe(1);
    }
  });

  it('floors fractional remaining fuel before comparing', () => {
    expect(starsForMoves(3.9, 10)).toBe(2);
    expect(starsForMoves(4.1, 10)).toBe(3);
    expect(starsForMoves(1.9, 10)).toBe(1);
    expect(starsForMoves(2.9, 10)).toBe(2);
  });
});
