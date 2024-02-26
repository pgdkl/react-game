import { describe, expect, it } from 'vitest';
import {
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from '../../src/game/board.js';
import {
  LEVELS,
  getLevelConfig,
  isCampaignLevel,
  normalizeLevel,
} from '../../src/game/levels.js';
import { solveOptimal } from '../../src/game/solver.js';

const PROGRESSION = [
  { level: 1, rows: 5, cols: 5, speciesCount: 3 },
  { level: 2, rows: 6, cols: 6, speciesCount: 3 },
  { level: 3, rows: 6, cols: 6, speciesCount: 4 },
  { level: 4, rows: 7, cols: 7, speciesCount: 4 },
  { level: 5, rows: 8, cols: 8, speciesCount: 4 },
  { level: 6, rows: 8, cols: 8, speciesCount: 5 },
  { level: 7, rows: 9, cols: 9, speciesCount: 5 },
  { level: 8, rows: 9, cols: 9, speciesCount: 5 },
  { level: 9, rows: 9, cols: 9, speciesCount: 6 },
  { level: 10, rows: 10, cols: 10, speciesCount: 6 },
  { level: 11, rows: 10, cols: 10, speciesCount: 6 },
  { level: 12, rows: 10, cols: 10, speciesCount: 6 },
];

describe('campaign catalogue', () => {
  it('contains exactly twelve deeply frozen levels', () => {
    expect(LEVELS).toHaveLength(12);
    expect(Object.isFrozen(LEVELS)).toBe(true);
    for (const level of LEVELS) {
      expect(Object.isFrozen(level)).toBe(true);
      expect(Object.isFrozen(level.board)).toBe(true);
    }
    expect(() => {
      LEVELS[0].par = 99;
    }).toThrow(TypeError);
    expect(() => {
      LEVELS.push({});
    }).toThrow(TypeError);
  });

  it('follows the documented size and species progression', () => {
    LEVELS.forEach((entry, index) => {
      const expected = PROGRESSION[index];
      expect(entry.level).toBe(expected.level);
      expect(entry.rows).toBe(expected.rows);
      expect(entry.cols).toBe(expected.cols);
      expect(entry.speciesCount).toBe(expected.speciesCount);
    });
  });

  it('gives every level a unique family-friendly name and tagline', () => {
    const names = LEVELS.map((entry) => entry.name);
    expect(new Set(names).size).toBe(12);
    for (const entry of LEVELS) {
      expect(typeof entry.name).toBe('string');
      expect(entry.name.length).toBeGreaterThan(2);
      expect(entry.name).not.toMatch(/[^\w\s'-]/);
      expect(typeof entry.tagline).toBe('string');
      expect(entry.tagline.length).toBeGreaterThan(10);
    }
    expect(names[0]).toBe('First Contact');
    expect(names[11]).toBe('Homebound');
  });

  it('stores boards as rectangular digit strings matching declared dimensions', () => {
    for (const entry of LEVELS) {
      expect(entry.board).toHaveLength(entry.rows);
      for (const row of entry.board) {
        expect(typeof row).toBe('string');
        expect(row).toHaveLength(entry.cols);
        expect(row).toMatch(new RegExp(`^[0-${entry.speciesCount - 1}]+$`));
      }
    }
  });

  it('uses every declared species and avoids mostly single-colour boards', () => {
    for (const entry of LEVELS) {
      const counts = new Array(entry.speciesCount).fill(0);
      for (const row of entry.board) {
        for (const char of row) {
          counts[Number(char)] += 1;
        }
      }
      const total = entry.rows * entry.cols;
      for (const count of counts) {
        expect(count).toBeGreaterThan(0);
      }
      expect(Math.max(...counts) / total).toBeLessThanOrEqual(0.4);
    }
  });

  it('ramps par and fuel slack gently from level 1 to level 12', () => {
    const pars = LEVELS.map((entry) => entry.par);
    expect(pars).toEqual([3, 4, 5, 7, 8, 9, 10, 11, 12, 14, 15, 16]);
    for (let i = 1; i < pars.length; i += 1) {
      expect(pars[i]).toBeGreaterThan(pars[i - 1]);
    }
    for (const entry of LEVELS) {
      expect(Number.isInteger(entry.par)).toBe(true);
      expect(entry.par).toBeGreaterThan(0);
      expect(Number.isInteger(entry.moves)).toBe(true);
      expect(entry.moves).toBeGreaterThanOrEqual(entry.par);
      const slack = entry.moves - entry.par;
      expect(slack).toBeGreaterThanOrEqual(1);
      expect(slack).toBeLessThanOrEqual(3);
    }
    expect(LEVELS[0].moves - LEVELS[0].par).toBeGreaterThanOrEqual(2);
    expect(LEVELS[1].moves - LEVELS[1].par).toBeGreaterThanOrEqual(2);
    expect(LEVELS[11].moves - LEVELS[11].par).toBeLessThanOrEqual(2);
  });
});

describe('isCampaignLevel', () => {
  it('accepts integer levels 1 through 12 only', () => {
    for (let level = 1; level <= 12; level += 1) {
      expect(isCampaignLevel(level)).toBe(true);
    }
    for (const invalid of [0, 13, 14, -1, 1.5, 12.1, NaN, Infinity, '3', null, undefined, true, {}]) {
      expect(isCampaignLevel(invalid)).toBe(false);
    }
  });
});

describe('normalizeLevel', () => {
  it('floors valid levels and clamps invalid values to 1', () => {
    expect(normalizeLevel(1)).toBe(1);
    expect(normalizeLevel(12)).toBe(12);
    expect(normalizeLevel(13)).toBe(13);
    expect(normalizeLevel(99)).toBe(99);
    expect(normalizeLevel(2.9)).toBe(2);
    for (const invalid of [0, -1, -5, 0.5, NaN, Infinity, -Infinity, '4', null, undefined, true, {}, []]) {
      expect(normalizeLevel(invalid)).toBe(1);
    }
  });
});

describe('campaign solvability', () => {
  it('is not initially complete on any campaign level', () => {
    for (const entry of LEVELS) {
      const board = parseBoard(entry.board, entry.speciesCount);
      const captured = initialCaptured(board);
      expect(countCaptured(captured)).toBeLessThan(entry.rows * entry.cols);
      expect(captured[0][0]).toBe(true);
    }
  });

  it('proves every campaign level optimal at exactly its par value', () => {
    let totalMs = 0;
    for (const entry of LEVELS) {
      const board = parseBoard(entry.board, entry.speciesCount);
      const captured = initialCaptured(board);
      const started = performance.now();
      const result = solveOptimal(board, captured, board[0][0]);
      const elapsed = performance.now() - started;
      totalMs += elapsed;
      expect(result).not.toBeNull();
      expect(result.optimal).toBe(true);
      expect(result.moves).toBe(entry.par);
      expect(result.solution).toHaveLength(entry.par);
      expect(result.moves).toBeLessThanOrEqual(entry.moves);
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
      expect(countCaptured(current)).toBe(entry.rows * entry.cols);
    }
    expect(totalMs).toBeLessThan(2000);
  });
});

describe('getLevelConfig for campaign levels', () => {
  it('returns fresh normalized campaign configs with numeric boards', () => {
    for (const entry of LEVELS) {
      const config = getLevelConfig(entry.level);
      expect(config).toEqual({
        level: entry.level,
        name: entry.name,
        tagline: entry.tagline,
        rows: entry.rows,
        cols: entry.cols,
        speciesCount: entry.speciesCount,
        moves: entry.moves,
        par: entry.par,
        board: parseBoard(entry.board, entry.speciesCount),
        procedural: false,
      });
      expect(Array.isArray(config.board)).toBe(true);
      expect(Array.isArray(config.board[0])).toBe(true);
      expect(typeof config.board[0][0]).toBe('number');
    }
  });

  it('never exposes shared mutable arrays', () => {
    const first = getLevelConfig(3);
    const snapshot = JSON.parse(JSON.stringify(first));
    first.board[0][0] = 9;
    first.board.push([9]);
    first.name = 'Changed';
    const second = getLevelConfig(3);
    expect(second).toEqual(snapshot);
    expect(second.board).not.toBe(first.board);
    expect(LEVELS[2].board[0][0]).toBe('2');
    expect(LEVELS[2].name).toBe('Asteroid Alley');
  });

  it('clamps invalid and fractional levels to campaign entries', () => {
    for (const invalid of [0, -5, NaN, Infinity, undefined, null, 'nope']) {
      expect(getLevelConfig(invalid).level).toBe(1);
      expect(getLevelConfig(invalid).name).toBe('First Contact');
    }
    expect(getLevelConfig(2.9).level).toBe(2);
    expect(getLevelConfig(12.7).level).toBe(12);
    expect(getLevelConfig(12.7).name).toBe('Homebound');
  });

  it('ignores procedural seeds for campaign levels', () => {
    expect(getLevelConfig(4, { seed: 1 })).toEqual(getLevelConfig(4, { seed: 9999 }));
  });
});
