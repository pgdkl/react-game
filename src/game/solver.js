/**
 * Deterministic Flood-It style solver for Aliens Go Home.
 *
 * The solver works on a precomputed component graph of the board. Every
 * monochromatic orthogonally connected region is a component; captured
 * territory is a bitmask over cells (BigInt). A move with colour `c`
 * captures every component of colour `c` that touches the captured
 * territory (or is partially captured already), which mirrors
 * `computeCapture` in board.js exactly for every reachable position.
 *
 * Only productive moves (colour different from the beam colour and
 * capturing at least one alien) are generated. Switching to a colour
 * that captures nothing can never shorten a solution, so ignoring such
 * moves keeps optimal search complete.
 */

/** Orthogonal neighbour offsets: up, down, left, right. */
const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Counts set bits in a non-negative BigInt.
 *
 * @param {bigint} value Bitmask to count.
 * @returns {number} Number of set bits.
 */
function popcountBigInt(value) {
  let bits = value;
  let count = 0;
  while (bits !== 0n) {
    bits &= bits - 1n;
    count += 1;
  }
  return count;
}

/**
 * Builds the component model used by all solver entry points.
 *
 * @param {ReadonlyArray<ReadonlyArray<number>>} board Parsed numeric board.
 * @returns {{
 *   rows: number,
 *   cols: number,
 *   colors: number[],
 *   colorMasks: bigint[],
 *   compsByColor: Array<Array<{ color: number, mask: bigint, adjMask: bigint, size: number }>>,
 *   colorIndex: Map<number, number>,
 *   allMask: bigint,
 *   keyShift: bigint
 * }} Component model.
 */
function buildModel(board) {
  const rows = Array.isArray(board) ? board.length : 0;
  const cols = rows > 0 && Array.isArray(board[0]) ? board[0].length : 0;
  const total = rows * cols;
  const cellColor = new Array(total);
  const compOf = new Int32Array(total).fill(-1);
  const isNumericColor = (value) => typeof value === 'number' && Number.isInteger(value);
  const rawColors = new Set();

  for (let r = 0; r < rows; r += 1) {
    const row = Array.isArray(board[r]) ? board[r] : [];
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      const value = row[c];
      cellColor[idx] = value;
      if (isNumericColor(value)) {
        rawColors.add(value);
      }
    }
  }

  const colors = Array.from(rawColors).sort((a, b) => a - b);
  const colorIndex = new Map();
  for (let i = 0; i < colors.length; i += 1) {
    colorIndex.set(colors[i], i);
  }
  const colorMasks = colors.map(() => 0n);
  const compsByColor = colors.map(() => []);
  let allMask = 0n;
  let nextCompId = 0;

  for (let start = 0; start < total; start += 1) {
    if (compOf[start] !== -1) {
      continue;
    }
    const color = cellColor[start];
    if (!isNumericColor(color)) {
      compOf[start] = -2;
      continue;
    }
    const ci = colorIndex.get(color);
    const compId = nextCompId;
    nextCompId += 1;
    const members = [];
    const stack = [start];
    compOf[start] = compId;
    let mask = 0n;
    while (stack.length > 0) {
      const idx = stack.pop();
      members.push(idx);
      const bit = 1n << BigInt(idx);
      mask |= bit;
      const r = Math.floor(idx / cols);
      const c = idx - r * cols;
      for (const [dr, dc] of DIRECTIONS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
          continue;
        }
        const nidx = nr * cols + nc;
        if (compOf[nidx] === -1 && cellColor[nidx] === color) {
          compOf[nidx] = compId;
          stack.push(nidx);
        }
      }
    }
    let adjMask = 0n;
    for (const idx of members) {
      const r = Math.floor(idx / cols);
      const c = idx - r * cols;
      for (const [dr, dc] of DIRECTIONS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
          continue;
        }
        const nidx = nr * cols + nc;
        if (!isNumericColor(cellColor[nidx])) {
          continue;
        }
        if (compOf[nidx] !== compId) {
          adjMask |= 1n << BigInt(nidx);
        }
      }
    }
    compsByColor[ci].push({ color, mask, adjMask, size: members.length });
    colorMasks[ci] |= mask;
    allMask |= mask;
  }

  const keyBits = Math.max(1, Math.ceil(Math.log2(colors.length + 1)));
  return {
    rows,
    cols,
    colors,
    colorMasks,
    compsByColor,
    colorIndex,
    allMask,
    keyShift: BigInt(keyBits),
  };
}

/**
 * Converts a 2D captured grid into a cell bitmask.
 *
 * @param {{ rows: number, cols: number, allMask: bigint }} model Component model.
 * @param {ReadonlyArray<ReadonlyArray<unknown>>} captured Captured grid.
 * @returns {bigint} Bitmask of captured cells on the board.
 */
function readCapturedMask(model, captured) {
  if (!Array.isArray(captured)) {
    return 0n;
  }
  let mask = 0n;
  for (let r = 0; r < model.rows; r += 1) {
    const row = captured[r];
    if (!Array.isArray(row)) {
      continue;
    }
    for (let c = 0; c < model.cols; c += 1) {
      if (row[c]) {
        mask |= 1n << BigInt(r * model.cols + c);
      }
    }
  }
  return mask & model.allMask;
}

/**
 * Resolves the beam colour to its index in the model colour list.
 *
 * @param {{ colorIndex: Map<number, number> }} model Component model.
 * @param {number} beamColor Current beam colour.
 * @returns {number} Colour index, or -1 when the beam colour is not on the board.
 */
function resolveBeamIndex(model, beamColor) {
  const index = model.colorIndex.get(beamColor);
  return index === undefined ? -1 : index;
}

/**
 * Generates all productive moves from a position, ordered by descending
 * immediate capture count and ascending colour index on ties.
 *
 * @param {ReturnType<typeof buildModel>} model Component model.
 * @param {bigint} mask Captured cell bitmask.
 * @param {number} beamIndex Index of the current beam colour, or -1.
 * @returns {Array<{ color: number, colorIndex: number, gainMask: bigint, gainCount: number }>} Ordered moves.
 */
function generateMoves(model, mask, beamIndex) {
  const moves = [];
  const { colors, compsByColor } = model;
  for (let ci = 0; ci < colors.length; ci += 1) {
    if (ci === beamIndex) {
      continue;
    }
    const comps = compsByColor[ci];
    let gainMask = 0n;
    let gainCount = 0;
    for (let i = 0; i < comps.length; i += 1) {
      const comp = comps[i];
      const overlap = comp.mask & mask;
      if (overlap === comp.mask) {
        continue;
      }
      if (((comp.adjMask | overlap) & mask) !== 0n) {
        gainMask |= comp.mask ^ overlap;
        gainCount += overlap === 0n ? comp.size : popcountBigInt(comp.mask ^ overlap);
      }
    }
    if (gainCount > 0) {
      moves.push({ color: colors[ci], colorIndex: ci, gainMask, gainCount });
    }
  }
  moves.sort((a, b) => b.gainCount - a.gainCount || a.colorIndex - b.colorIndex);
  return moves;
}

/**
 * Finds a valid sequence of productive moves that captures every cell by
 * repeatedly choosing the colour with the largest immediate capture.
 *
 * @param {ReadonlyArray<ReadonlyArray<number>>} board Parsed numeric board.
 * @param {ReadonlyArray<ReadonlyArray<boolean>>} captured Current captured grid.
 * @param {number} beamColor Current beam colour.
 * @returns {{ solution: number[], moves: number }} Greedy colour sequence and its length.
 */
export function greedySolution(board, captured, beamColor) {
  const model = buildModel(board);
  let mask = readCapturedMask(model, captured);
  if (mask === model.allMask) {
    return { solution: [], moves: 0 };
  }
  const solution = [];
  let beamIndex = resolveBeamIndex(model, beamColor);
  let guard = model.rows * model.cols + 1;
  while (mask !== model.allMask && guard > 0) {
    guard -= 1;
    const moves = generateMoves(model, mask, beamIndex);
    if (moves.length === 0) {
      break;
    }
    const best = moves[0];
    solution.push(best.color);
    mask |= best.gainMask;
    beamIndex = best.colorIndex;
  }
  return { solution, moves: solution.length };
}

/**
 * Admissible lower bound on the remaining moves: the number of distinct
 * colours that still have at least one uncaptured cell. Every such
 * colour must be charged at least once more.
 *
 * @param {ReturnType<typeof buildModel>} model Component model.
 * @param {bigint} mask Captured cell bitmask.
 * @returns {number} Lower bound on remaining moves.
 */
function countRemainingColors(model, mask) {
  const { colorMasks } = model;
  let count = 0;
  for (let i = 0; i < colorMasks.length; i += 1) {
    const colorMask = colorMasks[i];
    if ((colorMask & mask) !== colorMask) {
      count += 1;
    }
  }
  return count;
}

/**
 * Depth-first branch-and-bound step for one IDA* iteration.
 *
 * @param {ReturnType<typeof buildModel>} model Component model.
 * @param {bigint} mask Captured cell bitmask.
 * @param {number} beamIndex Index of the current beam colour, or -1.
 * @param {number} remaining Search depth still available.
 * @param {Map<bigint, number>} table Transposition table for this iteration.
 * @param {{ nodes: number, aborted: boolean, budget: number }} info Shared search counters.
 * @param {number[]} path Current colour path (mutated in place).
 * @returns {boolean} True when a complete capture was found within `remaining` moves.
 */
function searchOptimal(model, mask, beamIndex, remaining, table, info, path) {
  if (mask === model.allMask) {
    return true;
  }
  if (remaining <= 0) {
    return false;
  }
  if (countRemainingColors(model, mask) > remaining) {
    return false;
  }
  const key = (mask << model.keyShift) | BigInt(beamIndex + 1);
  const previous = table.get(key);
  if (previous !== undefined && previous >= remaining) {
    return false;
  }
  table.set(key, remaining);
  if (info.nodes >= info.budget) {
    info.aborted = true;
    return false;
  }
  info.nodes += 1;
  const moves = generateMoves(model, mask, beamIndex);
  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i];
    path.push(move.color);
    if (searchOptimal(model, mask | move.gainMask, move.colorIndex, remaining - 1, table, info, path)) {
      return true;
    }
    path.pop();
    if (info.aborted) {
      return false;
    }
  }
  return false;
}

/**
 * Solves a position optimally with iterative-deepening A*.
 *
 * Lower depths are exhausted before the depth of a returned solution, so
 * any non-null result is proven optimal. Returns null when no solution
 * exists within `maxDepth`, or when the node budget runs out before the
 * search can prove optimality.
 *
 * @param {ReadonlyArray<ReadonlyArray<number>>} board Parsed numeric board.
 * @param {ReadonlyArray<ReadonlyArray<boolean>>} captured Current captured grid.
 * @param {number} beamColor Current beam colour.
 * @param {{ maxDepth?: number, maxNodes?: number }} [options] Search limits.
 * @returns {{ solution: number[], moves: number, optimal: true, nodes: number } | null} Result or null.
 */
export function solveOptimal(board, captured, beamColor, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const model = buildModel(board);
  const initialMask = readCapturedMask(model, captured);
  if (initialMask === model.allMask) {
    return { solution: [], moves: 0, optimal: true, nodes: 0 };
  }
  const totalCells = model.rows * model.cols;
  const maxDepth = typeof opts.maxDepth === 'number' && Number.isFinite(opts.maxDepth)
    ? Math.max(0, Math.floor(opts.maxDepth))
    : totalCells;
  const maxNodes = typeof opts.maxNodes === 'number' && Number.isFinite(opts.maxNodes)
    ? Math.max(0, Math.floor(opts.maxNodes))
    : 200000;
  const startBeam = resolveBeamIndex(model, beamColor);
  const lowerBound = countRemainingColors(model, initialMask);
  const info = { nodes: 0, aborted: false, budget: maxNodes };
  for (let limit = lowerBound; limit <= maxDepth; limit += 1) {
    info.aborted = false;
    const table = new Map();
    const path = [];
    if (searchOptimal(model, initialMask, startBeam, limit, table, info, path)) {
      return { solution: path.slice(), moves: path.length, optimal: true, nodes: info.nodes };
    }
    if (info.aborted) {
      return null;
    }
  }
  return null;
}

/**
 * Computes a hint for the current position.
 *
 * When a finite positive `movesLeft` is supplied, the solver first tries
 * to prove an optimal winning line within that fuel budget. If it cannot
 * (no win exists, or the node budget was exhausted), a greedy line is
 * returned with `optimal: false` and a `feasible` flag describing whether
 * that line still fits within the remaining fuel.
 *
 * @param {ReadonlyArray<ReadonlyArray<number>>} board Parsed numeric board.
 * @param {ReadonlyArray<ReadonlyArray<boolean>>} captured Current captured grid.
 * @param {number} beamColor Current beam colour.
 * @param {{ movesLeft?: number, maxNodes?: number }} [options] Fuel budget and node limit.
 * @returns {{
 *   color: number | null,
 *   solution: number[],
 *   moves: number,
 *   feasible: boolean,
 *   optimal: boolean
 * } | null} Hint object, or null when every cell is already captured.
 */
export function findHintForPosition(board, captured, beamColor, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const { movesLeft } = opts;
  const maxNodes = typeof opts.maxNodes === 'number' && Number.isFinite(opts.maxNodes)
    ? Math.max(0, Math.floor(opts.maxNodes))
    : 150000;
  const model = buildModel(board);
  const initialMask = readCapturedMask(model, captured);
  if (initialMask === model.allMask) {
    return null;
  }
  const totalCells = model.rows * model.cols;
  const finiteMovesLeft = typeof movesLeft === 'number' && Number.isFinite(movesLeft);
  if (finiteMovesLeft && movesLeft > 0) {
    const maxDepth = Math.min(Math.floor(movesLeft), totalCells);
    const result = solveOptimal(board, captured, beamColor, { maxDepth, maxNodes });
    if (result && result.solution.length > 0) {
      return {
        color: result.solution[0],
        solution: result.solution,
        moves: result.solution.length,
        feasible: true,
        optimal: true,
      };
    }
  }
  const greedy = greedySolution(board, captured, beamColor);
  const feasible = !finiteMovesLeft || greedy.moves <= movesLeft;
  return {
    color: greedy.solution[0] ?? null,
    solution: greedy.solution,
    moves: greedy.moves,
    feasible,
    optimal: false,
  };
}
