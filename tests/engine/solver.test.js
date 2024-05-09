import { describe, expect, it } from 'vitest';
import {
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from '../../src/game/board.js';
import { LEVELS, generateProceduralLevel } from '../../src/game/levels.js';
import { deriveSeed, randomInt } from '../../src/game/random.js';
import {
  findHintForPosition,
  greedySolution,
  solveOptimal,
} from '../../src/game/solver.js';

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

const randomBoard = (rows, cols, species, seed) => {
  let state = seed;
  const lines = [];
  for (let r = 0; r < rows; r += 1) {
    let line = '';
    for (let c = 0; c < cols; c += 1) {
      const draw = randomInt(state, species);
      state = draw.state;
      line += String(draw.value);
    }
    lines.push(line);
  }
  return parseBoard(lines, species);
};

describe('greedySolution', () => {
  it('returns an empty solution for completed boards', () => {
    const done = parseBoard(['000', '000'], 3);
    expect(greedySolution(done, initialCaptured(done), 0)).toEqual({
      solution: [],
      moves: 0,
    });
    const board = parseBoard(['012', '210'], 3);
    const allCaptured = board.map((row) => row.map(() => true));
    expect(greedySolution(board, allCaptured, 0)).toEqual({ solution: [], moves: 0 });
  });

  it('picks the colour with the largest immediate capture', () => {
    const mixed = parseBoard(['01112', '02000'], 3);
    const mixedCaptured = initialCaptured(mixed);
    const first = computeCapture(mixed, mixedCaptured, 1);
    const second = computeCapture(mixed, mixedCaptured, 2);
    expect(first.count).toBe(3);
    expect(second.count).toBe(1);
    const greedy = greedySolution(mixed, mixedCaptured, 0);
    expect(greedy.solution[0]).toBe(1);
    expect(greedy).toEqual({ solution: [1, 0, 2], moves: 3 });
  });

  it('breaks capture-count ties with the lowest colour index', () => {
    const board = parseBoard(['011', '022'], 3);
    expect(greedySolution(board, initialCaptured(board), 0)).toEqual({
      solution: [1, 2],
      moves: 2,
    });
  });

  it('matches known routes on crafted boards', () => {
    const board = parseBoard(['012', '120', '201'], 3);
    expect(greedySolution(board, initialCaptured(board), 0)).toEqual({
      solution: [1, 2, 0, 1],
      moves: 4,
    });
  });

  it('is suboptimal on a board where a longer first grab loses', () => {
    const board = parseBoard(['2101', '2211', '0022', '0220'], 3);
    const captured = initialCaptured(board);
    const greedy = greedySolution(board, captured, board[0][0]);
    expect(greedy).toEqual({ solution: [1, 0, 2, 0], moves: 4 });
    const end = replaySolution(board, captured, board[0][0], greedy.solution);
    expect(countCaptured(end.captured)).toBe(16);
  });

  it('continues productively from a mid-game position', () => {
    const board = parseBoard(['012', '120', '201'], 3);
    const mid = computeCapture(board, initialCaptured(board), 1);
    const greedy = greedySolution(board, mid.captured, 1);
    expect(greedy).toEqual({ solution: [2, 0, 1], moves: 3 });
  });

  it('always completes on varied deterministic boards', () => {
    const specs = [
      [3, 3, 2],
      [4, 5, 3],
      [5, 4, 4],
      [6, 6, 3],
      [7, 5, 5],
      [8, 8, 6],
      [5, 7, 2],
      [9, 4, 6],
    ];
    for (let t = 0; t < specs.length; t += 1) {
      const [rows, cols, species] = specs[t];
      const board = randomBoard(rows, cols, species, deriveSeed('greedy-test', t));
      const captured = initialCaptured(board);
      const greedy = greedySolution(board, captured, board[0][0]);
      expect(greedy.moves).toBe(greedy.solution.length);
      expect(greedy.moves).toBeGreaterThan(0);
      const end = replaySolution(board, captured, board[0][0], greedy.solution);
      expect(countCaptured(end.captured)).toBe(rows * cols);
    }
  });

  it('ignores a beam colour that is absent from the board', () => {
    const board = parseBoard(['011', '022'], 3);
    expect(greedySolution(board, initialCaptured(board), 2)).toEqual({
      solution: [1, 2],
      moves: 2,
    });
  });

  it('does not mutate frozen inputs', () => {
    const board = deepFreeze(parseBoard(['012', '120', '201'], 3));
    const captured = deepFreeze(initialCaptured(board));
    const result = greedySolution(board, captured, 0);
    expect(result.moves).toBe(4);
  });
});

describe('findHintForPosition', () => {
  const board = parseBoard(['012', '120', '201'], 3);
  const captured = initialCaptured(board);

  it('returns null when the board is already fully captured', () => {
    expect(findHintForPosition(board, captured, 0, { movesLeft: 10 })).not.toBeNull();
    const allCaptured = board.map((row) => row.map(() => true));
    expect(findHintForPosition(board, allCaptured, 0, { movesLeft: 10 }))
      .toBeNull();
  });

  it('returns a proven optimal line when fuel is sufficient', () => {
    expect(findHintForPosition(board, captured, 0, { movesLeft: 10 })).toEqual({
      color: 1,
      solution: [1, 2, 0, 1],
      moves: 4,
      feasible: true,
      optimal: true,
    });
    expect(findHintForPosition(board, captured, 0, { movesLeft: 4 }).optimal).toBe(true);
  });

  it('falls back to a greedy line when fuel is too low', () => {
    const hint = findHintForPosition(board, captured, 0, { movesLeft: 2 });
    expect(hint).toEqual({
      color: 1,
      solution: [1, 2, 0, 1],
      moves: 4,
      feasible: false,
      optimal: false,
    });
    expect(findHintForPosition(board, captured, 0, { movesLeft: 1 }).feasible).toBe(false);
  });

  it('treats non-positive fuel as an infeasible greedy fallback', () => {
    for (const movesLeft of [0, -1, -10]) {
      const hint = findHintForPosition(board, captured, 0, { movesLeft });
      expect(hint.optimal).toBe(false);
      expect(hint.feasible).toBe(false);
      expect(hint.color).toBe(1);
    }
  });

  it('skips the optimal search when fuel is unbounded or non-finite', () => {
    for (const movesLeft of [undefined, Infinity, NaN, null]) {
      const hint = findHintForPosition(board, captured, 0, { movesLeft });
      expect(hint).toEqual({
        color: 1,
        solution: [1, 2, 0, 1],
        moves: 4,
        feasible: true,
        optimal: false,
      });
    }
    const noOptions = findHintForPosition(board, captured, 0);
    expect(noOptions.feasible).toBe(true);
    expect(noOptions.optimal).toBe(false);
  });

  it('falls back to greedy when the node budget blocks the optimal search', () => {
    const hint = findHintForPosition(board, captured, 0, { movesLeft: 10, maxNodes: 0 });
    expect(hint).toEqual({
      color: 1,
      solution: [1, 2, 0, 1],
      moves: 4,
      feasible: true,
      optimal: false,
    });
  });

  it('floors fractional fuel for the optimal depth limit', () => {
    expect(findHintForPosition(board, captured, 0, { movesLeft: 4.5 }).optimal).toBe(true);
    const fractional = findHintForPosition(board, captured, 0, { movesLeft: 3.5 });
    expect(fractional.optimal).toBe(false);
    expect(fractional.feasible).toBe(false);
  });

  it('finds a winning optimal line even when greedy would run out of fuel', () => {
    const tricky = parseBoard(['2101', '2211', '0022', '0220'], 3);
    const trickyCaptured = initialCaptured(tricky);
    const hint = findHintForPosition(tricky, trickyCaptured, tricky[0][0], { movesLeft: 3 });
    expect(hint.optimal).toBe(true);
    expect(hint.feasible).toBe(true);
    expect(hint.moves).toBe(3);
    expect(hint.solution).toEqual([1, 2, 0]);
    const end = replaySolution(tricky, trickyCaptured, tricky[0][0], hint.solution);
    expect(countCaptured(end.captured)).toBe(16);
  });

  it('always returns a playable first colour for unfinished positions', () => {
    for (let t = 0; t < 6; t += 1) {
      const random = randomBoard(4 + (t % 3), 4 + ((t * 2) % 3), 3 + (t % 3), deriveSeed('hint-test', t));
      const randomCaptured = initialCaptured(random);
      const hint = findHintForPosition(random, randomCaptured, random[0][0], {
        movesLeft: 3,
        maxNodes: 2000,
      });
      expect(hint).not.toBeNull();
      expect(Number.isInteger(hint.color)).toBe(true);
      expect(hint.solution[0]).toBe(hint.color);
      expect(hint.solution.length).toBe(hint.moves);
      const move = computeCapture(random, randomCaptured, hint.color);
      expect(move.count).toBeGreaterThan(0);
    }
  });

  it('is deterministic and does not mutate frozen inputs', () => {
    const frozenBoard = deepFreeze(parseBoard(['012', '120', '201'], 3));
    const frozenCaptured = deepFreeze(initialCaptured(frozenBoard));
    const first = findHintForPosition(frozenBoard, frozenCaptured, 0, { movesLeft: 5 });
    const second = findHintForPosition(frozenBoard, frozenCaptured, 0, { movesLeft: 5 });
    expect(second).toEqual(first);
    expect(JSON.stringify(frozenCaptured)).toBe(JSON.stringify(captured));
  });
});

describe('solver performance sanity', () => {
  it('solves a 5x5 crafted board quickly', () => {
    const board = parseBoard(['01210', '12021', '20102', '01021', '12102'], 5);
    const captured = initialCaptured(board);
    const started = performance.now();
    const result = solveOptimal(board, captured, board[0][0]);
    const elapsed = performance.now() - started;
    expect(result.moves).toBe(9);
    expect(elapsed).toBeLessThan(60);
  });

  it('solves every campaign level optimally with low average latency', () => {
    const startedAll = performance.now();
    for (const entry of LEVELS) {
      const board = parseBoard(entry.board, entry.speciesCount);
      const captured = initialCaptured(board);
      const started = performance.now();
      const result = solveOptimal(board, captured, board[0][0]);
      const elapsed = performance.now() - started;
      expect(result).not.toBeNull();
      expect(result.optimal).toBe(true);
      expect(result.moves).toBe(entry.par);
      expect(elapsed).toBeLessThan(300);
    }
    const total = performance.now() - startedAll;
    const average = total / LEVELS.length;
    expect(average).toBeLessThan(60);
    expect(total).toBeLessThan(1500);
  });

  it('returns procedural hints quickly within the node budget', () => {
    for (let level = 13; level <= 18; level += 1) {
      const config = generateProceduralLevel(level, 0);
      const lines = config.board.map((row) => row.join(''));
      const board = parseBoard(lines, 6);
      const captured = initialCaptured(board);
      const started = performance.now();
      const hint = findHintForPosition(board, captured, board[0][0], {
        movesLeft: config.moves,
        maxNodes: 150000,
      });
      const elapsed = performance.now() - started;
      expect(hint).not.toBeNull();
      expect(hint.optimal).toBe(true);
      expect(hint.feasible).toBe(true);
      expect(hint.moves).toBeLessThanOrEqual(config.par);
      expect(elapsed).toBeLessThan(60);
    }
  });
});
