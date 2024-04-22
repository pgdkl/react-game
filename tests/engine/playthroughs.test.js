import { describe, expect, it } from 'vitest';
import {
  chooseColor,
  createGame,
  getHint,
  getStars,
  nextLevel,
} from '../../src/game/engine.js';
import { LEVELS, getLevelConfig } from '../../src/game/levels.js';
import { fuelBonus, starsForMoves } from '../../src/game/scoring.js';

const playSolution = (start, solution) => {
  let state = start;
  let movesPlayed = 0;
  for (const color of solution) {
    const result = chooseColor(state, color);
    expect(result.moved).toBe(true);
    expect(result.state.lastEvents[0].type).toBe('beam');
    expect(result.state.lastEvents[0].color).toBe(color);
    state = result.state;
    movesPlayed += 1;
    if (state.status !== 'playing') {
      break;
    }
  }
  return { state, movesPlayed };
};

describe('campaign playthroughs via hints', () => {
  it('wins every campaign level by following its hint solution', () => {
    let totalScore = 0;
    for (const entry of LEVELS) {
      const start = createGame({ level: entry.level });
      const hint = getHint(start);
      expect(hint).not.toBeNull();
      expect(hint.optimal).toBe(true);
      expect(hint.feasible).toBe(true);
      expect(hint.moves).toBe(entry.par);
      expect(hint.color).toBe(hint.solution[0]);

      const { state, movesPlayed } = playSolution(start, hint.solution);
      expect(movesPlayed).toBe(entry.par);
      expect(movesPlayed).toBeLessThanOrEqual(hint.solution.length);
      expect(movesPlayed).toBeLessThanOrEqual(entry.moves);
      expect(state.status).toBe('won');
      expect(state.capturedCount).toBe(entry.rows * entry.cols);
      expect(state.capturedCount).toBe(state.totalAliens);
      expect(state.movesLeft).toBe(entry.moves - entry.par);
      expect(state.history).toHaveLength(entry.par);
      expect(state.stats.moves).toBe(entry.par);
      expect(state.stats.aliens).toBe(state.totalAliens - start.capturedCount);
      expect(state.score).toBeGreaterThanOrEqual(entry.par * 10);
      expect(state.score).toBeGreaterThan(0);
      expect(state.winningBonus).toBe(fuelBonus(state.movesLeft));
      expect(state.lastEvents.map((event) => event.type)).toEqual(['beam', 'bonus', 'won']);
      const stars = getStars(state);
      expect(stars).toBeGreaterThanOrEqual(1);
      expect(stars).toBeLessThanOrEqual(3);
      expect(stars).toBe(starsForMoves(state.movesLeft, entry.moves));
      expect(state.lastEvents[2].stars).toBe(stars);
      expect(state.lastEvents[2].level).toBe(entry.level);
      expect(getHint(state)).toBeNull();
      totalScore += state.score;
    }
    expect(totalScore).toBeGreaterThan(0);
  });

  it('chains nextLevel from every won campaign level', () => {
    for (const entry of LEVELS) {
      const start = createGame({ level: entry.level });
      const hint = getHint(start);
      const { state } = playSolution(start, hint.solution);
      expect(state.status).toBe('won');
      const next = nextLevel(state);
      expect(next.level).toBe(entry.level + 1);
      expect(next.status).toBe('playing');
      expect(next.score).toBe(0);
      expect(next.history).toEqual([]);
      expect(next.procedural).toBe(entry.level === 12);
    }
  });
});

describe('procedural hint playthroughs', () => {
  it('clears procedural level 13 by following one optimal hint per move', () => {
    const start = createGame({ level: 13, seed: 42 });
    const par = getLevelConfig(13, { seed: 42 }).par;
    expect(start.procedural).toBe(true);
    expect(start.levelName).toBe('Drift Belt 1');
    expect(par).toBe(14);
    let state = start;
    let movesPlayed = 0;
    while (state.status === 'playing') {
      const hint = getHint(state);
      expect(hint).not.toBeNull();
      expect(Number.isInteger(hint.color)).toBe(true);
      expect(hint.feasible).toBe(true);
      expect(hint.solution.length).toBe(hint.moves);
      expect(hint.color).toBe(hint.solution[0]);
      const result = chooseColor(state, hint.color);
      expect(result.moved).toBe(true);
      state = result.state;
      movesPlayed += 1;
      expect(movesPlayed).toBeLessThanOrEqual(start.moves);
    }
    expect(state.status).toBe('won');
    expect(state.capturedCount).toBe(start.rows * start.cols);
    expect(state.capturedCount).toBe(state.totalAliens);
    expect(movesPlayed).toBeLessThanOrEqual(par);
    expect(state.movesLeft).toBe(start.moves - movesPlayed);
    expect(state.movesLeft).toBeGreaterThanOrEqual(2);
    expect(state.score).toBeGreaterThanOrEqual(movesPlayed * 10);
    expect(getStars(state)).toBeGreaterThanOrEqual(1);
    expect(state.winningBonus).toBe(fuelBonus(state.movesLeft));
    expect(state.lastEvents.map((event) => event.type)).toEqual(['beam', 'bonus', 'won']);
    expect(getHint(state)).toBeNull();
  });

  it('clears a second procedural level and seed with hints', () => {
    const start = createGame({ level: 14, seed: 7 });
    const par = getLevelConfig(14, { seed: 7 }).par;
    expect(start.levelName).toBe('Nova Reach 2');
    const firstHint = getHint(start);
    expect(firstHint.optimal).toBe(true);
    expect(firstHint.feasible).toBe(true);
    const { state, movesPlayed } = playSolution(start, firstHint.solution);
    expect(state.status).toBe('won');
    expect(movesPlayed).toBeLessThanOrEqual(par);
    expect(state.capturedCount).toBe(start.totalAliens);
    expect(movesPlayed).toBe(firstHint.moves);
    expect(getStars(state)).toBeGreaterThanOrEqual(1);
  });
});
