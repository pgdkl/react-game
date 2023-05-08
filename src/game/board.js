/**
 * Board parsing and flood-fill helpers.
 *
 * Boards are rectangular 2D arrays of non-negative integer colour ids.
 * Captured grids are rectangular 2D arrays of booleans with the same
 * dimensions. Every helper is pure and never mutates its inputs.
 */

/**
 * Creates a deep copy of a 2D grid, copying each row.
 *
 * Non-array input yields an empty array; non-array rows are copied by
 * reference so callers still receive a fresh outer array.
 *
 * @template T
 * @param {ReadonlyArray<ReadonlyArray<T>>} grid Grid to clone.
 * @returns {T[][]} Fresh grid with fresh rows.
 */
export function cloneGrid(grid) {
  if (!Array.isArray(grid)) {
    return [];
  }
  return grid.map((row) => (Array.isArray(row) ? row.slice() : row));
}

/**
 * Parses a board definition into a fresh rectangular grid of colour ids.
 *
 * Accepted row formats:
 * - a string of digits, one digit per cell (for example `'0102'`);
 * - an array of single digit characters and/or integer numbers.
 *
 * @param {ReadonlyArray<string | ReadonlyArray<string | number>>} input Board rows.
 * @param {number} speciesCount Number of valid colours; cells must fall in 0..speciesCount-1.
 * @returns {number[][]} Fresh 2D numeric board.
 * @throws {TypeError} When the board is not a non-empty, non-ragged array of rows.
 * @throws {RangeError} When speciesCount is invalid or a cell colour is invalid.
 */
export function parseBoard(input, speciesCount) {
  if (!Number.isInteger(speciesCount) || speciesCount < 1) {
    throw new RangeError(`speciesCount must be a positive integer, received ${String(speciesCount)}`);
  }
  if (!Array.isArray(input) || input.length === 0) {
    throw new TypeError('Board must be a non-empty array of rows');
  }
  const grid = [];
  let width = 0;
  for (let r = 0; r < input.length; r += 1) {
    const rawRow = input[r];
    let cells;
    if (typeof rawRow === 'string') {
      if (rawRow.length === 0) {
        throw new TypeError(`Board row ${r} must not be empty`);
      }
      cells = rawRow.split('');
    } else if (Array.isArray(rawRow)) {
      if (rawRow.length === 0) {
        throw new TypeError(`Board row ${r} must not be empty`);
      }
      cells = rawRow;
    } else {
      throw new TypeError(`Board row ${r} must be a string or an array`);
    }
    if (r === 0) {
      width = cells.length;
    } else if (cells.length !== width) {
      throw new TypeError(`Board row ${r} has length ${cells.length}; expected ${width}`);
    }
    const row = [];
    for (let c = 0; c < cells.length; c += 1) {
      const cell = cells[c];
      let value;
      if (typeof cell === 'number') {
        value = cell;
      } else if (typeof cell === 'string') {
        if (!/^[0-9]$/.test(cell)) {
          throw new RangeError(`Board cell [${r}][${c}] must be a single digit, received ${JSON.stringify(cell)}`);
        }
        value = Number(cell);
      } else {
        throw new RangeError(`Board cell [${r}][${c}] must be a digit, received ${typeof cell}`);
      }
      if (!Number.isInteger(value) || value < 0 || value >= speciesCount) {
        throw new RangeError(`Board cell [${r}][${c}] colour ${String(value)} is outside 0..${speciesCount - 1}`);
      }
      row.push(value);
    }
    grid.push(row);
  }
  return grid;
}

/**
 * Computes the initial captured territory: the orthogonal connected
 * component of the top-left cell `(0, 0)` that shares its colour.
 *
 * @param {ReadonlyArray<ReadonlyArray<number>>} board Parsed numeric board.
 * @returns {boolean[][]} Fresh boolean grid marking the initial territory.
 */
export function initialCaptured(board) {
  if (!Array.isArray(board) || board.length === 0) {
    return [];
  }
  const captured = board.map((row) => (Array.isArray(row) ? row.map(() => false) : []));
  if (!Array.isArray(board[0]) || board[0].length === 0) {
    return captured;
  }
  const homeColor = board[0][0];
  if (homeColor === undefined || homeColor === null) {
    return captured;
  }
  const stack = [[0, 0]];
  captured[0][0] = true;
  while (stack.length > 0) {
    const [r, c] = stack.pop();
    const neighbours = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];
    for (const [nr, nc] of neighbours) {
      if (nr < 0 || nr >= board.length) {
        continue;
      }
      const row = board[nr];
      if (!Array.isArray(row) || nc < 0 || nc >= row.length) {
        continue;
      }
      if (captured[nr][nc] || row[nc] !== homeColor) {
        continue;
      }
      captured[nr][nc] = true;
      stack.push([nr, nc]);
    }
  }
  return captured;
}

/** Orthogonal neighbour offsets in reading order: up, down, left, right. */
const DIRECTIONS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Computes the result of charging the homing beam to `color` without
 * mutating the current position.
 *
 * Every uncaptured cell of the chosen colour that is orthogonally
 * connected to the captured territory (directly or through a chain of
 * same-coloured cells) is captured. Other colours act as walls.
 *
 * Invalid colours (non-integer or negative) are rejected as no-ops that
 * still return a cloned captured grid and an empty cell list.
 *
 * @param {ReadonlyArray<ReadonlyArray<number>>} board Parsed numeric board.
 * @param {ReadonlyArray<ReadonlyArray<boolean>>} captured Current captured grid.
 * @param {number} color Colour id to charge the beam with.
 * @returns {{ captured: boolean[][], cells: Array<{ row: number, col: number }>, count: number }}
 *   Fresh captured grid, newly captured cells in row-major order and their count.
 */
export function computeCapture(board, captured, color) {
  if (!Number.isInteger(color) || color < 0) {
    return { captured: cloneGrid(captured), cells: [], count: 0 };
  }
  if (!Array.isArray(board) || board.length === 0) {
    return { captured: [], cells: [], count: 0 };
  }
  const rows = board.length;
  const next = [];
  const queue = [];
  for (let r = 0; r < rows; r += 1) {
    const boardRow = Array.isArray(board[r]) ? board[r] : [];
    const capturedRow = Array.isArray(captured) && Array.isArray(captured[r]) ? captured[r] : [];
    const nextRow = [];
    for (let c = 0; c < boardRow.length; c += 1) {
      const isCaptured = Boolean(capturedRow[c]);
      nextRow.push(isCaptured);
      if (isCaptured) {
        queue.push(r, c);
      }
    }
    next.push(nextRow);
  }
  const cells = [];
  let head = 0;
  while (head < queue.length) {
    const r = queue[head];
    const c = queue[head + 1];
    head += 2;
    for (const [dr, dc] of DIRECTIONS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows) {
        continue;
      }
      const boardRow = board[nr];
      if (!Array.isArray(boardRow) || nc < 0 || nc >= boardRow.length) {
        continue;
      }
      if (next[nr][nc] || boardRow[nc] !== color) {
        continue;
      }
      next[nr][nc] = true;
      cells.push({ row: nr, col: nc });
      queue.push(nr, nc);
    }
  }
  cells.sort((a, b) => a.row - b.row || a.col - b.col);
  return { captured: next, cells, count: cells.length };
}

/**
 * Counts truthy cells in a captured grid.
 *
 * @param {ReadonlyArray<ReadonlyArray<unknown>>} captured Captured grid.
 * @returns {number} Number of truthy cells.
 */
export function countCaptured(captured) {
  if (!Array.isArray(captured)) {
    return 0;
  }
  let total = 0;
  for (const row of captured) {
    if (!Array.isArray(row)) {
      continue;
    }
    for (const cell of row) {
      if (cell) {
        total += 1;
      }
    }
  }
  return total;
}
