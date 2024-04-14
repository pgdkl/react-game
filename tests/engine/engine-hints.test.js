import { describe, expect, it, vi } from 'vitest';
import {
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from '../../src/game/board.js';
import {
  chooseColor,
  createGame,
  createGameFromConfig,
  getHint,
  getStars,
  nextLevel,
  previewMove,
  restartLevel,
  undoMove,
} from '../../src/game/engine.js';
import { LEVELS } from '../../src/game/levels.js';
import { greedySolution } from '../../src/game/solver.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
};

describe('previewMove', () => {
  it('reports the cells and count a colour would capture', () => {
    const state = createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 5 });
    expect(previewMove(state, 1)).toEqual({
      count: 2,
      cells: [
        { row: 0, col: 1 },
        { row: 1, col: 0 },
      ],
    });
    expect(previewMove(state, 2)).toEqual({ count: 0, cells: [] });
  });

  it('returns zero for the beam colour, invalid colours and non-playing states', () => {
    const state = createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 5 });
    const empty = { count: 0, cells: [] };
    expect(previewMove(state, state.beamColor)).toEqual(empty);
    for (const color of [-1, 3, 9, 1.5, NaN, '1', null, undefined, {}]) {
      expect(previewMove(state, color)).toEqual(empty);
    }
    expect(previewMove({ ...state, status: 'won' }, 1)).toEqual(empty);
    expect(previewMove({ ...state, status: 'lost' }, 1)).toEqual(empty);
    expect(previewMove(null, 1)).toEqual(empty);
    expect(previewMove(undefined, 1)).toEqual(empty);
  });

  it('matches computeCapture for every colour before and after a move', () => {
    const start = createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 5 });
    const states = [start, chooseColor(start, 1).state];
    for (const state of states) {
      for (let color = 0; color < state.speciesCount; color += 1) {
        if (color === state.beamColor) {
          expect(previewMove(state, color)).toEqual({ count: 0, cells: [] });
          continue;
        }
        const capture = computeCapture(state.board, state.captured, color);
        expect(previewMove(state, color)).toEqual({ count: capture.count, cells: capture.cells });
      }
    }
    expect(previewMove(states[1], 0).count).toBeGreaterThan(2);
  });

  it('is pure: frozen states are untouched and arrays are fresh', () => {
    const state = deepFreeze(createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 5 }));
    const before = JSON.stringify(state);
    const first = previewMove(state, 1);
    first.cells.push({ row: 9, col: 9 });
    const second = previewMove(state, 1);
    expect(second.count).toBe(2);
    expect(second.cells).toHaveLength(2);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('getStars', () => {
  it('returns zero unless the mission is won', () => {
    const playing = createGame({ level: 1 });
    expect(getStars(playing)).toBe(0);
    const lost = chooseColor(
      createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 1 }),
      1,
    ).state;
    expect(lost.status).toBe('lost');
    expect(getStars(lost)).toBe(0);
    expect(getStars(null)).toBe(0);
    expect(getStars(undefined)).toBe(0);
    expect(getStars({ ...playing, status: 'lost' })).toBe(0);
  });

  it('uses remaining and total fuel for won missions', () => {
    const won = chooseColor(createGameFromConfig({ board: ['011', '022'], moves: 5 }), 1).state;
    const final = chooseColor(won, 2).state;
    expect(final.status).toBe('won');
    expect(getStars(final)).toBe(3);

    const lastFuel = chooseColor(createGameFromConfig({ board: ['01', '11'], moves: 1 }), 1).state;
    expect(getStars(lastFuel)).toBe(1);

    const base = { ...final, status: 'won', moves: 20 };
    expect(getStars({ ...base, movesLeft: 7 })).toBe(3);
    expect(getStars({ ...base, movesLeft: 6 })).toBe(2);
    expect(getStars({ ...base, movesLeft: 3 })).toBe(2);
    expect(getStars({ ...base, movesLeft: 2 })).toBe(1);
    expect(getStars({ ...base, movesLeft: 0 })).toBe(1);
  });
});

describe('getHint', () => {
  it('returns null when the mission is not in progress or nothing is stranded', () => {
    const playing = createGame({ level: 1 });
    expect(getHint(playing)).not.toBeNull();
    expect(getHint({ ...playing, status: 'won' })).toBeNull();
    expect(getHint({ ...playing, status: 'lost' })).toBeNull();
    expect(getHint(null)).toBeNull();
    const allCaptured = playing.captured.map((row) => row.map(() => true));
    expect(
      getHint({ ...playing, captured: allCaptured, capturedCount: playing.totalAliens }),
    ).toBeNull();
    const won = chooseColor(createGameFromConfig({ board: ['01', '11'], moves: 1 }), 1).state;
    expect(getHint(won)).toBeNull();
    const lost = chooseColor(
      createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 1 }),
      1,
    ).state;
    expect(getHint(lost)).toBeNull();
  });

  it('returns an optimal proven hint on a small custom level', () => {
    const state = createGameFromConfig({ board: ['012', '120', '201'], moves: 8 });
    expect(getHint(state)).toEqual({
      color: 1,
      solution: [1, 2, 0, 1],
      moves: 4,
      feasible: true,
      optimal: true,
    });
    expect(getHint(state, { maxNodes: 150000 })).toEqual(getHint(state));
  });

  it('falls back to an infeasible greedy hint when fuel is short', () => {
    const game = createGameFromConfig({ board: ['012', '120', '201'], moves: 8 });
    const tight = { ...game, movesLeft: 2 };
    expect(getHint(tight)).toEqual({
      color: 1,
      solution: [1, 2, 0, 1],
      moves: 4,
      feasible: false,
      optimal: false,
    });
    expect(getHint({ ...game, movesLeft: 0 })).toEqual({
      color: 1,
      solution: [1, 2, 0, 1],
      moves: 4,
      feasible: false,
      optimal: false,
    });
  });

  it('falls back to greedy when the node budget blocks the optimal search', () => {
    const game = createGameFromConfig({ board: ['012', '120', '201'], moves: 8 });
    const greedy = greedySolution(
      parseBoard(['012', '120', '201'], 3),
      initialCaptured(parseBoard(['012', '120', '201'], 3)),
      0,
    );
    const hint = getHint(game, { maxNodes: 0 });
    expect(hint).toEqual({
      color: greedy.solution[0],
      solution: greedy.solution,
      moves: greedy.moves,
      feasible: greedy.moves <= game.movesLeft,
      optimal: false,
    });
  });

  it('returns an optimal feasible hint for every campaign opening position', () => {
    for (const entry of LEVELS) {
      const state = createGame({ level: entry.level });
      const hint = getHint(state);
      expect(hint).not.toBeNull();
      expect(hint.optimal).toBe(true);
      expect(hint.feasible).toBe(true);
      expect(hint.moves).toBe(entry.par);
      expect(hint.solution).toHaveLength(entry.par);
      expect(hint.color).toBe(hint.solution[0]);
      expect(hint.color).not.toBe(state.beamColor);
      const move = previewMove(state, hint.color);
      expect(move.count).toBeGreaterThan(0);
      expect(move.count).toBeLessThanOrEqual(entry.rows * entry.cols);
    }
  });

  it('provides a hint whose solution wins when played through', () => {
    const start = createGameFromConfig({ board: ['012', '120', '201'], moves: 8 });
    const hint = getHint(start);
    let state = start;
    for (const color of hint.solution) {
      const result = chooseColor(state, color);
      expect(result.moved).toBe(true);
      state = result.state;
    }
    expect(state.status).toBe('won');
    expect(state.capturedCount).toBe(9);
    expect(state.movesLeft).toBe(4);
    expect(getHint(state)).toBeNull();
  });

  it('is deterministic and never mutates frozen state', () => {
    const frozen = deepFreeze(createGame({ level: 5 }));
    const before = JSON.stringify(frozen);
    const first = getHint(frozen);
    const second = getHint(frozen);
    expect(second).toEqual(first);
    expect(JSON.stringify(frozen)).toBe(before);
  });
});

describe('determinism and purity', () => {
  it('produces identical states and hints for identical inputs', () => {
    const a = createGame({ level: 13, seed: 'same-seed' });
    const b = createGame({ level: 13, seed: 'same-seed' });
    expect(b).toEqual(a);
    const hintA = getHint(a);
    const hintB = getHint(b);
    expect(hintB).toEqual(hintA);
    const nextA = chooseColor(a, hintA.color);
    const nextB = chooseColor(b, hintB.color);
    expect(nextA.moved).toBe(true);
    expect(nextB.state).toEqual(nextA.state);
  });

  it('does not rely on Math.random', () => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random must not be used by the engine');
    });
    try {
      let state = createGame({ level: 13, seed: 4 });
      const hint = getHint(state);
      expect(hint).not.toBeNull();
      expect(previewMove(state, hint.color).count).toBeGreaterThan(0);
      expect(hint.solution.length).toBeGreaterThan(0);
      for (const color of hint.solution) {
        const result = chooseColor(state, color);
        expect(result.moved).toBe(true);
        state = result.state;
        if (state.status !== 'playing') {
          break;
        }
      }
      expect(state.status).toBe('won');
      expect(getStars(state)).toBeGreaterThanOrEqual(1);
      const undone = undoMove(state);
      expect(undone.undone).toBe(false);
      const restarted = restartLevel(state);
      expect(restarted.status).toBe('playing');
      const next = nextLevel(restarted);
      expect(next.level).toBe(14);
    } finally {
      spy.mockRestore();
    }
  });

  it('handles deeply frozen boards through hint and move flows', () => {
    const start = deepFreeze(createGameFromConfig({ board: ['011', '022'], moves: 4 }));
    const preview = previewMove(start, 1);
    expect(preview.count).toBe(2);
    const move = chooseColor(start, 1);
    expect(move.moved).toBe(true);
    const hint = getHint(move.state);
    expect(hint).not.toBeNull();
    expect(hint.optimal).toBe(true);
    expect(hint.color).toBe(2);
    expect(undoMove(move.state).state.capturedCount).toBe(2);
  });
});
