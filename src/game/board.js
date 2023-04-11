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
