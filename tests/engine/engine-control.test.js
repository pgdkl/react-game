import { describe, expect, it } from 'vitest';
import {
  chooseColor,
  createGame,
  createGameFromConfig,
  nextLevel,
  previewMove,
  restartLevel,
  undoMove,
} from '../../src/game/engine.js';
import { generateProceduralLevel, getLevelConfig } from '../../src/game/levels.js';
import { deriveSeed } from '../../src/game/random.js';

const findProductiveColor = (state) => {
  for (let color = 0; color < state.speciesCount; color += 1) {
    if (previewMove(state, color).count > 0) {
      return color;
    }
  }
  return null;
};

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
};

describe('undoMove', () => {
  it('rejects when there is no history left', () => {
    const game = createGame({ level: 1 });
    expect(undoMove(game)).toEqual({ state: game, undone: false, reason: 'no-history' });
    expect(undoMove(game).state).toBe(game);
    expect(undoMove(null)).toEqual({ state: null, undone: false, reason: 'not-playing' });
  });

  it('rejects undo once the mission is won or lost', () => {
    const winStart = createGameFromConfig({ board: ['01', '11'], moves: 1 });
    const won = chooseColor(winStart, 1).state;
    expect(won.status).toBe('won');
    expect(undoMove(won)).toEqual({ state: won, undone: false, reason: 'not-playing' });
    expect(undoMove(won).state).toBe(won);

    const loseStart = createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 1 });
    const lost = chooseColor(loseStart, 1).state;
    expect(lost.status).toBe('lost');
    expect(undoMove(lost)).toEqual({ state: lost, undone: false, reason: 'not-playing' });
    expect(undoMove({ ...lost, status: 'won' }).reason).toBe('not-playing');
  });

  it('restores every field from the latest snapshot and counts the undo', () => {
    const initial = deepFreeze(createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 5 }));
    const moved = chooseColor(initial, 1).state;
    const result = undoMove(moved);
    expect(result.undone).toBe(true);
    const restored = result.state;
    expect(restored).not.toBe(moved);
    expect(restored.captured).toEqual(initial.captured);
    expect(restored.captured).toBe(initial.captured);
    expect(restored.capturedCount).toBe(initial.capturedCount);
    expect(restored.beamColor).toBe(initial.beamColor);
    expect(restored.movesLeft).toBe(initial.movesLeft);
    expect(restored.score).toBe(initial.score);
    expect(restored.streak).toBe(initial.streak);
    expect(restored.maxStreak).toBe(initial.maxStreak);
    expect(restored.winningBonus).toBe(initial.winningBonus);
    expect(restored.status).toBe('playing');
    expect(restored.history).toEqual([]);
    expect(restored.stats).toEqual({ moves: 0, aliens: 0, undos: 1, maxCapture: 0, maxStreak: 0 });
    expect(restored.lastEvents).toEqual([
      { type: 'undo', beamColor: 0, movesLeft: 5, score: 0 },
    ]);
    expect(restored.board).toBe(initial.board);
    expect(restored.moves).toBe(initial.moves);
    expect(restored.level).toBe(initial.level);
    expect(restored.levelName).toBe(initial.levelName);
    expect(restored.tagline).toBe(initial.tagline);
    expect(restored.seed).toBe(initial.seed);
    expect(restored.rngState).toBe(initial.rngState);
    expect(restored.procedural).toBe(initial.procedural);
    expect(restored.totalAliens).toBe(initial.totalAliens);
    // The moved state was not mutated.
    expect(moved.capturedCount).toBe(3);
    expect(moved.score).toBe(50);
    expect(moved.history).toHaveLength(1);
  });

  it('walks back through multiple moves and increments undos cumulatively', () => {
    const start = createGameFromConfig({ board: ['012', '102', '222'], moves: 5 });
    const one = chooseColor(start, 1).state;
    const two = chooseColor(one, 2).state;
    expect(two.capturedCount).toBe(8);
    expect(two.score).toBe(260);
    expect(two.streak).toBe(2);
    expect(two.maxStreak).toBe(2);
    expect(two.movesLeft).toBe(3);

    const firstUndo = undoMove(two);
    expect(firstUndo.undone).toBe(true);
    const backToOne = firstUndo.state;
    expect(backToOne.capturedCount).toBe(3);
    expect(backToOne.score).toBe(50);
    expect(backToOne.streak).toBe(1);
    expect(backToOne.maxStreak).toBe(1);
    expect(backToOne.beamColor).toBe(1);
    expect(backToOne.movesLeft).toBe(4);
    expect(backToOne.winningBonus).toBe(0);
    expect(backToOne.history).toHaveLength(1);
    expect(backToOne.stats).toEqual({ moves: 1, aliens: 2, undos: 1, maxCapture: 2, maxStreak: 1 });
    expect(backToOne.lastEvents).toEqual([
      { type: 'undo', beamColor: 1, movesLeft: 4, score: 50 },
    ]);

    const secondUndo = undoMove(backToOne);
    expect(secondUndo.undone).toBe(true);
    const backToStart = secondUndo.state;
    expect(backToStart.captured).toEqual(start.captured);
    expect(backToStart.capturedCount).toBe(1);
    expect(backToStart.score).toBe(0);
    expect(backToStart.streak).toBe(0);
    expect(backToStart.maxStreak).toBe(0);
    expect(backToStart.beamColor).toBe(0);
    expect(backToStart.movesLeft).toBe(5);
    expect(backToStart.history).toEqual([]);
    expect(backToStart.stats).toEqual({ moves: 0, aliens: 0, undos: 2, maxCapture: 0, maxStreak: 0 });
    expect(backToStart.lastEvents).toEqual([
      { type: 'undo', beamColor: 0, movesLeft: 5, score: 0 },
    ]);

    const thirdUndo = undoMove(backToStart);
    expect(thirdUndo).toEqual({ state: backToStart, undone: false, reason: 'no-history' });
  });

  it('lets a move be replayed after undo and keeps undo counts intact', () => {
    const start = createGameFromConfig({ board: ['011', '022'], moves: 4 });
    const moved = chooseColor(start, 1).state;
    const undone = undoMove(moved).state;
    const replayed = chooseColor(undone, 1).state;
    expect(replayed.captured).toEqual(moved.captured);
    expect(replayed.score).toBe(moved.score);
    expect(replayed.movesLeft).toBe(moved.movesLeft);
    expect(replayed.stats).toEqual({ ...moved.stats, undos: 1 });
    expect(replayed.history).toHaveLength(1);
    expect(replayed.history[0].stats).toEqual({ moves: 0, aliens: 0, undos: 1, maxCapture: 0, maxStreak: 0 });
  });

  it('works on frozen states without mutating them', () => {
    const moved = deepFreeze(chooseColor(createGameFromConfig({ board: ['011', '022'], moves: 4 }), 1).state);
    const before = JSON.stringify(moved);
    const result = undoMove(moved);
    expect(result.undone).toBe(true);
    expect(JSON.stringify(moved)).toBe(before);
    expect(result.state.stats.undos).toBe(1);
  });
});

describe('restartLevel', () => {
  it('recreates a campaign level fresh from the same seed', () => {
    const initial = createGame({ level: 3 });
    const color = findProductiveColor(initial);
    expect(color).not.toBeNull();
    const moved = chooseColor(initial, color).state;
    expect(moved.score).toBeGreaterThan(0);
    expect(moved.history).toHaveLength(1);

    const restarted = restartLevel(moved);
    expect(restarted).toEqual(createGame({ level: 3, seed: moved.seed }));
    expect(restarted).not.toBe(moved);
    expect(restarted.level).toBe(3);
    expect(restarted.levelName).toBe(initial.levelName);
    expect(restarted.status).toBe('playing');
    expect(restarted.score).toBe(0);
    expect(restarted.movesLeft).toBe(initial.moves);
    expect(restarted.captured).toEqual(initial.captured);
    expect(restarted.capturedCount).toBe(initial.capturedCount);
    expect(restarted.beamColor).toBe(initial.beamColor);
    expect(restarted.history).toEqual([]);
    expect(restarted.stats).toEqual({ moves: 0, aliens: 0, undos: 0, maxCapture: 0, maxStreak: 0 });
    expect(restarted.lastEvents).toEqual([]);
    expect(moved.history).toHaveLength(1);
  });

  it('recreates the exact same procedural board for the same seed', () => {
    const initial = createGame({ level: 13, seed: 42 });
    const color = findProductiveColor(initial);
    const moved = chooseColor(initial, color).state;
    const restarted = restartLevel(moved);
    expect(restarted).toEqual(createGame({ level: 13, seed: 42 }));
    expect(restarted.board).toEqual(initial.board);
    expect(restarted.levelName).toBe('Drift Belt 1');
    expect(restarted.procedural).toBe(true);
    expect(restarted.movesLeft).toBe(16);
    expect(restarted.seed).toBe(42);
  });

  it('restarts finished missions and resets outcomes', () => {
    const won = chooseColor(
      createGameFromConfig({ board: ['01', '11'], moves: 1 }, { level: 4, seed: 11 }),
      1,
    ).state;
    expect(won.status).toBe('won');
    const restarted = restartLevel(won);
    expect(restarted.status).toBe('playing');
    expect(restarted.level).toBe(4);
    expect(restarted.levelName).toBe(getLevelConfig(4).name);
    expect(restarted).toEqual(createGame({ level: 4, seed: 11 }));
    expect(restarted.score).toBe(0);
    expect(restarted.winningBonus).toBe(0);
    expect(restarted.history).toEqual([]);
  });

  it('accepts explicit seed and config overrides', () => {
    const config = { board: ['011', '022'], moves: 3, name: 'Custom Restart' };
    const initial = createGame({ level: 2, seed: 5, config });
    const moved = chooseColor(initial, 1).state;
    const restarted = restartLevel(moved, { config });
    expect(restarted).toEqual(initial);
    expect(restarted.levelName).toBe('Custom Restart');
    expect(restarted.movesLeft).toBe(3);

    const reseeded = restartLevel(moved, { config, seed: 99 });
    expect(reseeded.seed).toBe(99);
    expect(reseeded.board).toEqual(initial.board);
    expect(reseeded.status).toBe('playing');

    const procedural = createGame({ level: 13, seed: 42 });
    const otherSeed = restartLevel(procedural, { seed: 7 });
    expect(otherSeed.seed).toBe(7);
    expect(otherSeed.board).toEqual(generateProceduralLevel(13, 7).board);
  });
});

describe('nextLevel', () => {
  it('advances to the next campaign level with a derived seed', () => {
    const first = createGame({ level: 1 });
    const next = nextLevel(first);
    const expectedSeed = deriveSeed('next', first.seed, 2);
    expect(next.level).toBe(2);
    expect(next.levelName).toBe('Moonbeam');
    expect(next.rows).toBe(6);
    expect(next.cols).toBe(6);
    expect(next.speciesCount).toBe(3);
    expect(next.moves).toBe(7);
    expect(next.movesLeft).toBe(7);
    expect(next.procedural).toBe(false);
    expect(next.seed).toBe(expectedSeed);
    expect(next.rngState).toBe(expectedSeed);
    expect(next.seed).not.toBe(first.seed);
    expect(next.board).toEqual(getLevelConfig(2).board);
    expect(next.status).toBe('playing');
    expect(next.score).toBe(0);
    expect(next.history).toEqual([]);
    expect(next.stats).toEqual({ moves: 0, aliens: 0, undos: 0, maxCapture: 0, maxStreak: 0 });
    expect(next.lastEvents).toEqual([]);
    expect(nextLevel(first)).toEqual(next);
  });

  it('moves from the last campaign level into procedural level 13', () => {
    const last = createGame({ level: 12 });
    const next = nextLevel(last);
    const expectedSeed = deriveSeed('next', last.seed, 13);
    expect(next.level).toBe(13);
    expect(next.levelName).toBe('Drift Belt 1');
    expect(next.procedural).toBe(true);
    expect(next.rows).toBe(8);
    expect(next.moves).toBe(16);
    expect(next.seed).toBe(expectedSeed);
    expect(next.board).toEqual(generateProceduralLevel(13, expectedSeed).board);
  });

  it('advances procedural levels with a fresh derived seed', () => {
    const current = createGame({ level: 13, seed: 42 });
    const next = nextLevel(current);
    const expectedSeed = deriveSeed('next', 42, 14);
    expect(next.level).toBe(14);
    expect(next.levelName).toBe('Nova Reach 2');
    expect(next.procedural).toBe(true);
    expect(next.seed).toBe(expectedSeed);
    expect(next.board).toEqual(generateProceduralLevel(14, expectedSeed).board);
    expect(next.board).not.toEqual(current.board);
  });

  it('honours an explicit seed override', () => {
    const current = createGame({ level: 13, seed: 5 });
    const next = nextLevel(current, { seed: 123 });
    expect(next.level).toBe(14);
    expect(next.seed).toBe(123);
    expect(next.board).toEqual(generateProceduralLevel(14, 123).board);
  });

  it('starts a fresh playing state even when called on a finished mission', () => {
    const won = chooseColor(
      createGameFromConfig({ board: ['01', '11'], moves: 1 }, { level: 4, seed: 9 }),
      1,
    ).state;
    const next = nextLevel(won);
    expect(next.level).toBe(5);
    expect(next.levelName).toBe(getLevelConfig(5).name);
    expect(next.status).toBe('playing');
    expect(next.score).toBe(0);
    expect(next.winningBonus).toBe(0);
    expect(next.history).toEqual([]);
    expect(next.lastEvents).toEqual([]);
    expect(next.movesLeft).toBe(getLevelConfig(5).moves);
    expect(next.seed).toBe(deriveSeed('next', 9, 5));
  });
});
