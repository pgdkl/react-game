import { describe, expect, it } from 'vitest';
import {
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from '../../src/game/board.js';
import {
  generateProceduralLevel,
  getLevelConfig,
  getProceduralRoute,
} from '../../src/game/levels.js';
import { solveOptimal } from '../../src/game/solver.js';

const boardToLines = (board) => board.map((row) => row.join(''));

const replayRoute = (board, route) => {
  const rows = board.length;
  const cols = board[0].length;
  const total = rows * cols;
  let captured = initialCaptured(board);
  let beam = board[0][0];
  let used = 0;
  for (const color of route) {
    if (countCaptured(captured) === total) {
      break;
    }
    expect(color).not.toBe(beam);
    const result = computeCapture(board, captured, color);
    expect(result.count).toBeGreaterThan(0);
    captured = result.captured;
    beam = color;
    used += 1;
  }
  return { captured, used, beam };
};

const expectedRouteLength = (level) => Math.min(26, 14 + Math.floor((level - 13) / 5));

describe('generateProceduralLevel basics', () => {
  it('returns normalized configs for levels 13 through 18', () => {
    for (let level = 13; level <= 18; level += 1) {
      const config = generateProceduralLevel(level, 0);
      const size = 8 + ((level - 13) % 4);
      const routeLength = expectedRouteLength(level);
      expect(Object.keys(config).sort()).toEqual([
        'board',
        'cols',
        'level',
        'moves',
        'name',
        'par',
        'procedural',
        'rows',
        'speciesCount',
        'tagline',
      ]);
      expect(config.level).toBe(level);
      expect(config.rows).toBe(size);
      expect(config.cols).toBe(size);
      expect(config.speciesCount).toBe(6);
      expect(config.par).toBe(routeLength);
      expect(config.moves).toBe(routeLength + 2);
      expect(config.procedural).toBe(true);
      expect(config.tagline).toBe('Endless Expedition');
      expect(config.board).toHaveLength(size);
      for (const row of config.board) {
        expect(row).toHaveLength(size);
        for (const cell of row) {
          expect(Number.isInteger(cell)).toBe(true);
          expect(cell).toBeGreaterThanOrEqual(0);
          expect(cell).toBeLessThan(6);
        }
      }
    }
  });

  it('cycles board sizes 8..11 and grows the route length every five levels', () => {
    const sizes = [13, 14, 15, 16, 17, 18, 19, 20].map((level) => getLevelConfig(level, { seed: 3 }).rows);
    expect(sizes).toEqual([8, 9, 10, 11, 8, 9, 10, 11]);
    expect(getLevelConfig(13, { seed: 1 }).par).toBe(14);
    expect(getLevelConfig(17, { seed: 1 }).par).toBe(14);
    expect(getLevelConfig(18, { seed: 1 }).par).toBe(15);
    expect(getLevelConfig(22, { seed: 1 }).par).toBe(15);
    expect(getLevelConfig(23, { seed: 1 }).par).toBe(16);
    expect(getLevelConfig(33, { seed: 1 }).par).toBe(18);
    expect(getLevelConfig(43, { seed: 1 }).par).toBe(20);
    expect(getLevelConfig(73, { seed: 1 }).par).toBe(26);
    expect(getLevelConfig(100, { seed: 1 }).par).toBe(26);
    expect(getLevelConfig(100).moves).toBe(28);
  });

  it('uses several species and avoids single-colour boards', () => {
    for (let level = 13; level <= 18; level += 1) {
      const config = generateProceduralLevel(level, 0);
      const used = new Set(config.board.flat());
      expect(used.size).toBeGreaterThanOrEqual(2);
      const total = config.rows * config.cols;
      const counts = new Map();
      for (const cell of config.board.flat()) {
        counts.set(cell, (counts.get(cell) || 0) + 1);
      }
      expect(Math.max(...counts.values()) / total).toBeLessThan(0.6);
      expect(config.par).toBeGreaterThanOrEqual(14);
      expect(config.moves).toBe(config.par + 2);
    }
  });
});

describe('procedural planned routes', () => {
  it('exposes a route whose consecutive colours differ', () => {
    for (let level = 13; level <= 18; level += 1) {
      const config = generateProceduralLevel(level, 0);
      const route = getProceduralRoute(level, 0);
      expect(Array.isArray(route)).toBe(true);
      expect(route).toHaveLength(config.par);
      expect(route[0]).not.toBe(config.board[0][0]);
      for (let i = 1; i < route.length; i += 1) {
        expect(route[i]).not.toBe(route[i - 1]);
      }
      for (const color of route) {
        expect(color).toBeGreaterThanOrEqual(0);
        expect(color).toBeLessThan(6);
      }
    }
  });

  it('captures the whole board with the planned route in at most k moves', () => {
    for (const level of [13, 14, 15, 16, 17, 18, 23, 31]) {
      for (const seed of [0, 1, 7]) {
        const config = generateProceduralLevel(level, seed);
        const board = parseBoard(boardToLines(config.board), 6);
        const route = getProceduralRoute(level, seed);
        expect(route).toHaveLength(config.par);
        const { captured, used } = replayRoute(board, route);
        expect(countCaptured(captured)).toBe(config.rows * config.cols);
        expect(used).toBeLessThanOrEqual(config.par);
        expect(used).toBeGreaterThan(0);
      }
    }
  });

  it('is solved by the optimal solver within the planned route length', () => {
    for (let level = 13; level <= 18; level += 1) {
      const config = generateProceduralLevel(level, 0);
      const board = parseBoard(boardToLines(config.board), 6);
      const captured = initialCaptured(board);
      const started = performance.now();
      const result = solveOptimal(board, captured, board[0][0]);
      const elapsed = performance.now() - started;
      expect(result).not.toBeNull();
      expect(result.optimal).toBe(true);
      expect(result.moves).toBeLessThanOrEqual(config.par);
      expect(result.solution).toHaveLength(result.moves);
      expect(elapsed).toBeLessThan(500);
      let current = captured;
      let beam = board[0][0];
      for (const color of result.solution) {
        expect(color).not.toBe(beam);
        const move = computeCapture(board, current, color);
        expect(move.count).toBeGreaterThan(0);
        current = move.captured;
        beam = color;
      }
      expect(countCaptured(current)).toBe(config.rows * config.cols);
    }
  });

  it('solves a larger procedural level within the route budget', () => {
    const config = generateProceduralLevel(23, 0);
    expect(config.par).toBe(16);
    const board = parseBoard(boardToLines(config.board), 6);
    const result = solveOptimal(board, initialCaptured(board), board[0][0], { maxNodes: 150000 });
    expect(result).not.toBeNull();
    expect(result.optimal).toBe(true);
    expect(result.moves).toBeLessThanOrEqual(config.par);
  });
});
