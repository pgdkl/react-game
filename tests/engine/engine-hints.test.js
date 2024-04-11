import { describe, expect, it } from 'vitest';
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
  previewMove,
} from '../../src/game/engine.js';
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
