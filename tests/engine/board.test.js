import { describe, expect, it } from 'vitest';
import { cloneGrid, parseBoard } from '../../src/game/board.js';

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
