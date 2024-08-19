/**
 * Tracks newly captured cells after a productive move so the board can
 * animate them with a pop and beam flash.
 *
 * Detection compares the previous and current engine states: a move
 * keeps the exact same `board` reference (the engine replaces captured
 * grids immutably) and increases `capturedCount`. Undo, restart, level
 * changes and new games therefore never trigger capture animations.
 */

import { useEffect, useRef, useState } from 'react';

const EMPTY_CELLS = new Set();
const EMPTY_CAPTURE = Object.freeze({ active: false, cells: EMPTY_CELLS });

/**
 * Builds the stable key used for a board cell.
 *
 * @param {number} row Row index.
 * @param {number} col Column index.
 * @returns {string} Cell key.
 */
export function captureCellKey(row, col) {
  return `${row}:${col}`;
}

/**
 * Watches engine states and returns the cells captured by the latest move.
 *
 * @param {object | null | undefined} game Current engine state.
 * @param {boolean} animations Whether animations are enabled.
 * @param {number} [duration=480] Highlight duration in milliseconds.
 * @returns {{ active: boolean, cells: Set<string> }} Capture flash descriptor.
 */
export function useCaptureFlash(game, animations, duration = 480) {
  const [capture, setCapture] = useState(EMPTY_CAPTURE);
  const previousRef = useRef(null);

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = game || null;
    if (!animations || !game || !previous) {
      setCapture((current) => (current.active ? EMPTY_CAPTURE : current));
      return undefined;
    }
    const sameBoard = previous.board === game.board;
    const increased = typeof game.capturedCount === 'number'
      && typeof previous.capturedCount === 'number'
      && game.capturedCount > previous.capturedCount;
    if (!sameBoard || !increased || !Array.isArray(game.captured) || !Array.isArray(previous.captured)) {
      setCapture((current) => (current.active ? EMPTY_CAPTURE : current));
      return undefined;
    }
    const cells = new Set();
    for (let r = 0; r < game.captured.length; r += 1) {
      const row = game.captured[r];
      const prevRow = previous.captured[r];
      if (!Array.isArray(row)) {
        continue;
      }
      for (let c = 0; c < row.length; c += 1) {
        if (row[c] && !(Array.isArray(prevRow) && prevRow[c])) {
          cells.add(captureCellKey(r, c));
        }
      }
    }
    if (cells.size === 0) {
      setCapture((current) => (current.active ? EMPTY_CAPTURE : current));
      return undefined;
    }
    setCapture({ active: true, cells });
    const timer = setTimeout(() => setCapture(EMPTY_CAPTURE), duration);
    return () => clearTimeout(timer);
  }, [game, animations, duration]);

  return capture;
}

export default useCaptureFlash;
