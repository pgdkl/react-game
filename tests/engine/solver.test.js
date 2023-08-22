import { describe, expect, it } from 'vitest';
import {
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from '../../src/game/board.js';
import { solveOptimal } from '../../src/game/solver.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
};

const replaySolution = (board, captured, beamColor, solution) => {
  let current = captured;
  let beam = beamColor;
  for (const color of solution) {
    expect(color).not.toBe(beam);
    const result = computeCapture(board, current, color);
    expect(result.count).toBeGreaterThan(0);
    current = result.captured;
    beam = color;
  }
  return { captured: current, beamColor: beam };
};

describe('solveOptimal on completed boards', () => {
  it('returns an empty optimal solution when every cell is captured', () => {
    const board = parseBoard(['000', '000', '000'], 3);
    const captured = initialCaptured(board);
    expect(solveOptimal(board, captured, 0)).toEqual({
      solution: [],
      moves: 0,
      optimal: true,
      nodes: 0,
    });
  });

  it('handles single-cell boards and explicit full capture grids', () => {
    const single = parseBoard(['2'], 3);
    expect(solveOptimal(single, initialCaptured(single), 2)).toEqual({
      solution: [],
      moves: 0,
      optimal: true,
      nodes: 0,
    });
    const board = parseBoard(['012', '210'], 3);
    const allCaptured = board.map((row) => row.map(() => true));
    expect(solveOptimal(board, allCaptured, 0)).toEqual({
      solution: [],
      moves: 0,
      optimal: true,
      nodes: 0,
    });
  });
});

describe('solveOptimal on crafted boards', () => {
  it('solves a one-move board and counts one expanded node', () => {
    const board = parseBoard(['01', '11'], 2);
    const captured = initialCaptured(board);
    const result = solveOptimal(board, captured, 0);
    expect(result).toEqual({ solution: [1], moves: 1, optimal: true, nodes: 1 });
    const end = replaySolution(board, captured, 0, result.solution);
    expect(countCaptured(end.captured)).toBe(4);
  });

  it('solves a two-move board with tie-breaking by ascending colour', () => {
    const board = parseBoard(['011', '022'], 3);
    const captured = initialCaptured(board);
    const result = solveOptimal(board, captured, 0);
    expect(result).toEqual({ solution: [1, 2], moves: 2, optimal: true, nodes: 2 });
    const end = replaySolution(board, captured, 0, result.solution);
    expect(countCaptured(end.captured)).toBe(6);
  });

  it('solves three-step and four-step mixed boards', () => {
    const board = parseBoard(['012', '120', '201'], 3);
    const captured = initialCaptured(board);
    const result = solveOptimal(board, captured, board[0][0]);
    expect(result).toEqual({
      solution: [1, 2, 0, 1],
      moves: 4,
      optimal: true,
      nodes: 5,
    });
    const end = replaySolution(board, captured, board[0][0], result.solution);
    expect(countCaptured(end.captured)).toBe(9);

    const four = parseBoard(['0012', '0122', '1220', '2201'], 4);
    const fourCaptured = initialCaptured(four);
    const fourResult = solveOptimal(four, fourCaptured, four[0][0]);
    expect(fourResult).toEqual({
      solution: [1, 2, 0, 1],
      moves: 4,
      optimal: true,
      nodes: 5,
    });
    const fourEnd = replaySolution(four, fourCaptured, four[0][0], fourResult.solution);
    expect(countCaptured(fourEnd.captured)).toBe(16);
  });

  it('solves larger crafted boards optimally', () => {
    const board = parseBoard(
      ['01210', '12021', '20102', '01021', '12102'],
      5,
    );
    const captured = initialCaptured(board);
    const result = solveOptimal(board, captured, board[0][0]);
    expect(result.optimal).toBe(true);
    expect(result.moves).toBe(9);
    expect(result.solution).toEqual([1, 2, 0, 1, 0, 2, 1, 0, 2]);
    const end = replaySolution(board, captured, board[0][0], result.solution);
    expect(countCaptured(end.captured)).toBe(25);
  });

  it('continues optimally from a mid-game position', () => {
    const board = parseBoard(['012', '120', '201'], 3);
    const captured = initialCaptured(board);
    const mid = computeCapture(board, captured, 1);
    const result = solveOptimal(board, mid.captured, 1);
    expect(result).toEqual({
      solution: [2, 0, 1],
      moves: 3,
      optimal: true,
      nodes: result.nodes,
    });
    expect(result.nodes).toBeGreaterThan(0);
    const end = replaySolution(board, mid.captured, 1, result.solution);
    expect(countCaptured(end.captured)).toBe(9);
  });

  it('finds a shorter solution than a suboptimal greedy route', () => {
    const board = parseBoard(['2101', '2211', '0022', '0220'], 3);
    const captured = initialCaptured(board);
    const result = solveOptimal(board, captured, board[0][0]);
    expect(result.optimal).toBe(true);
    expect(result.moves).toBe(3);
    expect(result.solution).toEqual([1, 2, 0]);
    const end = replaySolution(board, captured, board[0][0], result.solution);
    expect(countCaptured(end.captured)).toBe(16);
  });

  it('excludes the current beam colour from candidates', () => {
    const board = parseBoard(['01', '11'], 2);
    const captured = initialCaptured(board);
    expect(solveOptimal(board, captured, 1)).toBeNull();
  });
});

describe('solveOptimal limits and determinism', () => {
  it('returns null when no solution fits within maxDepth', () => {
    const board = parseBoard(['011', '022'], 3);
    const captured = initialCaptured(board);
    expect(solveOptimal(board, captured, 0, { maxDepth: 0 })).toBeNull();
    expect(solveOptimal(board, captured, 0, { maxDepth: 1 })).toBeNull();
    expect(solveOptimal(board, captured, 0, { maxDepth: 2 })).toEqual({
      solution: [1, 2],
      moves: 2,
      optimal: true,
      nodes: 2,
    });
    const longer = parseBoard(['012', '120', '201'], 3);
    const longerCaptured = initialCaptured(longer);
    expect(solveOptimal(longer, longerCaptured, 0, { maxDepth: 3 })).toBeNull();
    expect(solveOptimal(longer, longerCaptured, 0, { maxDepth: 4 }).moves).toBe(4);
  });

  it('returns null when the node budget is exhausted before proving optimality', () => {
    const twoStep = parseBoard(['011', '022'], 3);
    const captured = initialCaptured(twoStep);
    expect(solveOptimal(twoStep, captured, 0, { maxNodes: 0 })).toBeNull();
    expect(solveOptimal(twoStep, captured, 0, { maxNodes: 1 })).toBeNull();
    expect(solveOptimal(twoStep, captured, 0, { maxNodes: 2 }).moves).toBe(2);

    const oneStep = parseBoard(['01', '11'], 2);
    expect(solveOptimal(oneStep, initialCaptured(oneStep), 0, { maxNodes: 1 })).toEqual({
      solution: [1],
      moves: 1,
      optimal: true,
      nodes: 1,
    });
  });

  it('treats non-finite limits defensively', () => {
    const board = parseBoard(['011', '022'], 3);
    const captured = initialCaptured(board);
    expect(solveOptimal(board, captured, 0, { maxDepth: NaN, maxNodes: NaN }).moves).toBe(2);
    expect(solveOptimal(board, captured, 0, { maxDepth: undefined, maxNodes: undefined }).moves).toBe(2);
  });

  it('is deterministic across repeated calls', () => {
    const board = parseBoard(['0120', '1201', '2012', '0120'], 4);
    const captured = initialCaptured(board);
    const first = solveOptimal(board, captured, board[0][0]);
    const second = solveOptimal(board, captured, board[0][0]);
    expect(second).toEqual(first);
    expect(first.solution).toEqual([1, 2, 0, 1, 2, 0]);
  });

  it('never mutates frozen board or captured inputs', () => {
    const board = deepFreeze(parseBoard(['0120', '1201', '2012', '0120'], 4));
    const captured = deepFreeze(initialCaptured(board));
    const boardSnapshot = JSON.stringify(board);
    const capturedSnapshot = JSON.stringify(captured);
    const result = solveOptimal(board, captured, board[0][0]);
    expect(result.moves).toBe(6);
    expect(JSON.stringify(board)).toBe(boardSnapshot);
    expect(JSON.stringify(captured)).toBe(capturedSnapshot);
  });
});
