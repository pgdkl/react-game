import { describe, expect, it } from 'vitest';
import {
  cloneGrid,
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from '../../src/game/board.js';

describe('cloneGrid', () => {
  it('deep-clones rows into a fresh grid', () => {
    const source = [
      [0, 1, 2],
      [3, 4, 5],
    ];
    const copy = cloneGrid(source);
    expect(copy).toEqual(source);
    expect(copy).not.toBe(source);
    expect(copy[0]).not.toBe(source[0]);
    expect(copy[1]).not.toBe(source[1]);
  });

  it('isolates the clone from later mutations', () => {
    const source = [
      [true, false],
      [false, true],
    ];
    const copy = cloneGrid(source);
    copy[0][0] = false;
    copy.push([true, true]);
    expect(source).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it('returns an empty array for non-array input', () => {
    expect(cloneGrid(null)).toEqual([]);
    expect(cloneGrid(undefined)).toEqual([]);
    expect(cloneGrid('01')).toEqual([]);
    expect(cloneGrid({ 0: [1] })).toEqual([]);
  });
});

describe('parseBoard', () => {
  it('parses rows given as digit strings', () => {
    const parsed = parseBoard(['012', '120', '201'], 3);
    expect(parsed).toEqual([
      [0, 1, 2],
      [1, 2, 0],
      [2, 0, 1],
    ]);
  });

  it('parses rows given as arrays of digit characters and numbers', () => {
    const parsed = parseBoard(
      [
        ['0', 1, '2', 3],
        [3, '2', 1, '0'],
      ],
      4,
    );
    expect(parsed).toEqual([
      [0, 1, 2, 3],
      [3, 2, 1, 0],
    ]);
  });

  it('accepts single-cell and single-row boards', () => {
    expect(parseBoard(['2'], 3)).toEqual([[2]]);
    expect(parseBoard([['1', '0', '2']], 3)).toEqual([[1, 0, 2]]);
  });

  it('returns fresh numeric arrays without mutating the input', () => {
    const input = [
      ['0', '1'],
      ['1', '0'],
    ];
    const snapshot = input.map((row) => row.slice());
    const parsed = parseBoard(input, 2);
    parsed[0][0] = 1;
    expect(input).toEqual(snapshot);
    expect(parseBoard(input, 2)).toEqual([
      [0, 1],
      [1, 0],
    ]);
    expect(typeof parsed[0][1]).toBe('number');
  });

  it('throws TypeError for non-array or empty boards', () => {
    for (const invalid of [null, undefined, '01', '0', 12, true, { rows: [] }, []]) {
      expect(() => parseBoard(invalid, 3)).toThrow(TypeError);
    }
  });

  it('throws TypeError for empty, non-array or ragged rows', () => {
    expect(() => parseBoard([''], 3)).toThrow(TypeError);
    expect(() => parseBoard([[]], 3)).toThrow(TypeError);
    expect(() => parseBoard([null], 3)).toThrow(TypeError);
    expect(() => parseBoard([[0, 1], null], 3)).toThrow(TypeError);
    expect(() => parseBoard([0, 1], 3)).toThrow(TypeError);
    expect(() => parseBoard([{ 0: 1 }], 3)).toThrow(TypeError);
    expect(() => parseBoard(['012', '12'], 3)).toThrow(TypeError);
    expect(() => parseBoard([['0', '1'], ['0']], 3)).toThrow(TypeError);
    expect(() => parseBoard(['012', ['0', '1', '2', '0']], 3)).toThrow(TypeError);
  });

  it('throws RangeError for invalid species counts', () => {
    for (const speciesCount of [0, -1, -3, 1.5, NaN, Infinity, undefined, null, '3', {}]) {
      expect(() => parseBoard(['012'], speciesCount)).toThrow(RangeError);
    }
  });

  it('throws RangeError for invalid or out-of-range colours', () => {
    expect(() => parseBoard(['012'], 2)).toThrow(RangeError);
    expect(() => parseBoard([['0', '3']], 3)).toThrow(RangeError);
    expect(() => parseBoard([[0, -1]], 3)).toThrow(RangeError);
    expect(() => parseBoard([[0, 2.5]], 3)).toThrow(RangeError);
    expect(() => parseBoard([[0, NaN]], 3)).toThrow(RangeError);
    expect(() => parseBoard([[0, '10']], 3)).toThrow(RangeError);
    expect(() => parseBoard([['0', 'a']], 3)).toThrow(RangeError);
    expect(() => parseBoard([['0', ' 1']], 3)).toThrow(RangeError);
    expect(() => parseBoard([[0, null]], 3)).toThrow(RangeError);
    expect(() => parseBoard([[0, undefined]], 3)).toThrow(RangeError);
    expect(() => parseBoard([[0, true]], 3)).toThrow(RangeError);
    expect(() => parseBoard([[0, [1]]], 3)).toThrow(RangeError);
    expect(() => parseBoard(['0a'], 3)).toThrow(RangeError);
    expect(() => parseBoard(['0-1'], 3)).toThrow(RangeError);
  });
});

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
};

const parseCaptured = (rows) => rows.map((row) => row.split('').map((cell) => cell === '1'));

describe('initialCaptured', () => {
  it('marks the orthogonal same-colour component of the top-left cell', () => {
    const board = parseBoard(['0010', '0110', '2001'], 3);
    const captured = initialCaptured(board);
    expect(captured).toEqual(parseCaptured(['1100', '1000', '0000']));
  });

  it('does not connect diagonal neighbours', () => {
    const board = parseBoard(['01', '10'], 2);
    expect(initialCaptured(board)).toEqual(parseCaptured(['10', '00']));
  });

  it('captures the whole board when it is a single colour and handles single cells', () => {
    expect(initialCaptured([[1, 1], [1, 1]])).toEqual([[true, true], [true, true]]);
    expect(initialCaptured([[3]])).toEqual([[true]]);
  });

  it('follows winding paths through the territory', () => {
    const board = parseBoard(
      [
        '00010',
        '01110',
        '01000',
      ],
      2,
    );
    const captured = initialCaptured(board);
    expect(captured).toEqual(
      parseCaptured([
        '11100',
        '10000',
        '10000',
      ]),
    );
  });

  it('returns a fresh grid and never mutates the board', () => {
    const board = deepFreeze([
      [0, 1],
      [1, 0],
    ]);
    const first = initialCaptured(board);
    first[0][0] = false;
    expect(initialCaptured(board)).toEqual([
      [true, false],
      [false, false],
    ]);
    expect(board).toEqual([
      [0, 1],
      [1, 0],
    ]);
  });

  it('handles empty or malformed input defensively', () => {
    expect(initialCaptured([])).toEqual([]);
    expect(initialCaptured(null)).toEqual([]);
    expect(initialCaptured([[]])).toEqual([[]]);
  });
});

describe('computeCapture', () => {
  const board = parseBoard(
    [
      '0110',
      '1011',
      '1122',
    ],
    3,
  );

  it('flood-fills the connected component of the chosen colour', () => {
    const captured = initialCaptured(board);
    const result = computeCapture(board, captured, 1);
    expect(result.count).toBe(7);
    expect(result.cells).toEqual([
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 1, col: 0 },
      { row: 1, col: 2 },
      { row: 1, col: 3 },
      { row: 2, col: 0 },
      { row: 2, col: 1 },
    ]);
    expect(result.captured).toEqual(
      parseCaptured([
        '1110',
        '1011',
        '1100',
      ]),
    );
  });

  it('returns cells in row-major order even when discovery order differs', () => {
    const shaped = parseBoard(
      [
        '0120',
        '2221',
        '0221',
      ],
      3,
    );
    const captured = initialCaptured(shaped);
    const result = computeCapture(shaped, captured, 2);
    const sorted = result.cells.slice().sort((a, b) => a.row - b.row || a.col - b.col);
    expect(result.cells).toEqual(sorted);
    expect(result.count).toBe(result.cells.length);
    expect(result.captured[1][0]).toBe(true);
    expect(result.captured[1][1]).toBe(true);
    expect(result.captured[1][2]).toBe(true);
    expect(result.captured[2][1]).toBe(true);
    expect(result.captured[1][3]).toBe(false);
  });

  it('chains through newly captured cells to reach an L-shaped pocket', () => {
    const lBoard = parseBoard(['0202', '2220'], 3);
    let captured = initialCaptured(lBoard);
    const first = computeCapture(lBoard, captured, 2);
    expect(first.cells).toEqual([
      { row: 0, col: 1 },
      { row: 1, col: 0 },
      { row: 1, col: 1 },
      { row: 1, col: 2 },
    ]);
    expect(first.count).toBe(4);
    captured = first.captured;
    const second = computeCapture(lBoard, captured, 0);
    expect(second.cells).toEqual([
      { row: 0, col: 2 },
      { row: 1, col: 3 },
    ]);
    expect(second.count).toBe(2);
  });

  it('seeds the flood from every captured cell and never crosses other colours', () => {
    const splitBoard = parseBoard(['0101', '1010'], 2);
    const captured = [
      [true, false, false, false],
      [false, false, false, true],
    ];
    const result = computeCapture(splitBoard, captured, 1);
    expect(result.cells).toEqual([
      { row: 0, col: 1 },
      { row: 0, col: 3 },
      { row: 1, col: 0 },
      { row: 1, col: 2 },
    ]);
    expect(result.count).toBe(4);
    expect(result.captured).toEqual(
      parseCaptured([
        '1101',
        '1011',
      ]),
    );
  });

  it('returns zero cells for a colour that does not touch the territory', () => {
    const captured = initialCaptured(board);
    const result = computeCapture(board, captured, 2);
    expect(result.count).toBe(0);
    expect(result.cells).toEqual([]);
    expect(result.captured).toEqual(captured);
    expect(result.captured).not.toBe(captured);
    expect(result.captured[0]).not.toBe(captured[0]);
  });

  it('treats out-of-range integer colours as empty captures', () => {
    const captured = initialCaptured(board);
    for (const color of [3, 6, 99]) {
      const result = computeCapture(board, captured, color);
      expect(result).toEqual({ captured, cells: [], count: 0 });
    }
  });

  it('rejects invalid colour values with an empty cloned result', () => {
    const captured = initialCaptured(board);
    for (const color of [-1, 1.5, NaN, Infinity, '1', null, undefined, {}]) {
      const result = computeCapture(board, captured, color);
      expect(result.count).toBe(0);
      expect(result.cells).toEqual([]);
      expect(result.captured).toEqual(captured);
      expect(result.captured).not.toBe(captured);
    }
  });

  it('does not mutate frozen inputs', () => {
    const frozenBoard = deepFreeze(parseBoard(['012', '210', '102'], 3));
    const frozenCaptured = deepFreeze(initialCaptured(frozenBoard));
    const boardBefore = JSON.stringify(frozenBoard);
    const capturedBefore = JSON.stringify(frozenCaptured);
    const result = computeCapture(frozenBoard, frozenCaptured, 1);
    expect(result.count).toBe(2);
    expect(result.cells).toEqual([
      { row: 0, col: 1 },
      { row: 1, col: 1 },
    ]);
    expect(JSON.stringify(frozenBoard)).toBe(boardBefore);
    expect(JSON.stringify(frozenCaptured)).toBe(capturedBefore);
    expect(result.captured).not.toBe(frozenCaptured);
  });

  it('ignores null board cells', () => {
    const weirdBoard = [[0, null, 1], [null, 1, 1]];
    const captured = [[true, false, false], [false, false, false]];
    const result = computeCapture(weirdBoard, captured, 1);
    expect(result.count).toBe(0);
    expect(result.captured).toEqual(captured);
  });
});

describe('countCaptured', () => {
  it('counts truthy cells across the grid', () => {
    expect(countCaptured([[true, false], [true, true]])).toBe(3);
    expect(countCaptured([[false, false], [false, false]])).toBe(0);
    expect(countCaptured([[]])).toBe(0);
  });

  it('treats any truthy value as captured and skips malformed rows', () => {
    expect(countCaptured([[1, 0, 'x'], null, [undefined, true]])).toBe(3);
  });

  it('returns zero for non-grid input', () => {
    expect(countCaptured(null)).toBe(0);
    expect(countCaptured(undefined)).toBe(0);
    expect(countCaptured('11')).toBe(0);
  });
});
