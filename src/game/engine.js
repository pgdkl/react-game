/**
 * Pure, immutable game state transitions for Aliens Go Home.
 *
 * Every function takes a plain serialisable state object and returns a
 * new state (or the same reference when a move is rejected at the top
 * level). Inputs are never mutated, so frozen states and boards work.
 */

import { SPECIES } from './constants.js';
import {
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from './board.js';
import { normalizeSeed } from './random.js';
import { getLevelConfig, normalizeLevel } from './levels.js';

/**
 * Creates a fresh zeroed statistics record.
 *
 * @returns {{ moves: number, aliens: number, undos: number, maxCapture: number, maxStreak: number }}
 *   Fresh statistics object.
 */
function createEmptyStats() {
  return { moves: 0, aliens: 0, undos: 0, maxCapture: 0, maxStreak: 0 };
}

/**
 * Builds a fresh playable state from a custom level configuration.
 *
 * The config must provide a `board` (row strings or numeric rows) and
 * may provide `moves` (positive integer, defaults to rows × cols),
 * `speciesCount` (defaults to the highest colour id on the board plus
 * one, capped at the roster size), `name`/`levelName`, `tagline` and
 * `procedural`.
 *
 * @param {{
 *   board: ReadonlyArray<string | ReadonlyArray<string | number>>,
 *   moves?: number,
 *   speciesCount?: number,
 *   name?: string,
 *   levelName?: string,
 *   tagline?: string,
 *   procedural?: boolean
 * }} config Custom level configuration.
 * @param {{ level?: number, seed?: number | string }} [options] Level number and seed override.
 * @returns {object} Fresh engine state.
 * @throws {TypeError} When config or its board is missing or malformed.
 * @throws {RangeError} When moves, speciesCount or board cells are invalid.
 */
export function createGameFromConfig(config, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const resolvedLevel = normalizeLevel(opts.level === undefined ? 1 : opts.level);
  if (!config || typeof config !== 'object' || !Array.isArray(config.board)) {
    throw new TypeError('Game config must provide a board array');
  }
  let speciesCount;
  let board;
  if (config.speciesCount === undefined) {
    board = parseBoard(config.board, SPECIES.length);
    let maxColor = 0;
    for (const row of board) {
      for (const cell of row) {
        if (cell > maxColor) {
          maxColor = cell;
        }
      }
    }
    speciesCount = Math.max(1, maxColor + 1);
  } else {
    speciesCount = config.speciesCount;
    if (!Number.isInteger(speciesCount) || speciesCount < 1 || speciesCount > SPECIES.length) {
      throw new RangeError(`speciesCount must be an integer between 1 and ${SPECIES.length}`);
    }
    board = parseBoard(config.board, speciesCount);
  }
  const rows = board.length;
  const cols = board[0].length;
  let totalMoves;
  if (config.moves === undefined) {
    totalMoves = rows * cols;
  } else if (Number.isInteger(config.moves) && config.moves > 0) {
    totalMoves = config.moves;
  } else {
    throw new RangeError('Game config moves must be a positive integer');
  }
  const fallbackName = `Level ${resolvedLevel}`;
  let levelName = fallbackName;
  if (typeof config.name === 'string' && config.name.length > 0) {
    levelName = config.name;
  } else if (typeof config.levelName === 'string' && config.levelName.length > 0) {
    levelName = config.levelName;
  }
  const tagline = typeof config.tagline === 'string' ? config.tagline : '';
  const captured = initialCaptured(board);
  const capturedCount = countCaptured(captured);
  const totalAliens = rows * cols;
  const resolvedSeed = normalizeSeed(opts.seed ?? resolvedLevel);
  return {
    level: resolvedLevel,
    levelName,
    tagline,
    rows,
    cols,
    speciesCount,
    board,
    captured,
    capturedCount,
    totalAliens,
    beamColor: board[0][0],
    moves: totalMoves,
    movesLeft: totalMoves,
    score: 0,
    status: 'playing',
    streak: 0,
    maxStreak: 0,
    winningBonus: 0,
    history: [],
    seed: resolvedSeed,
    rngState: resolvedSeed,
    procedural: Boolean(config.procedural),
    stats: createEmptyStats(),
    lastEvents: [],
  };
}

/**
 * Creates a fresh game state for a campaign, procedural or custom level.
 *
 * When `config` is supplied it is delegated to
 * {@link createGameFromConfig}. Otherwise the level is resolved through
 * {@link getLevelConfig}: campaign levels use their fixed boards, while
 * procedural levels are generated from the resolved seed.
 *
 * @param {{ level?: number, seed?: number | string, config?: object }} [options] Game options.
 * @returns {object} Fresh engine state.
 */
export function createGame(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const resolvedLevel = normalizeLevel(opts.level === undefined ? 1 : opts.level);
  if (opts.config !== undefined && opts.config !== null) {
    return createGameFromConfig(opts.config, { level: resolvedLevel, seed: opts.seed });
  }
  const resolvedSeed = normalizeSeed(opts.seed ?? resolvedLevel);
  const config = getLevelConfig(resolvedLevel, { seed: resolvedSeed });
  return createGameFromConfig(
    {
      board: config.board,
      moves: config.moves,
      speciesCount: config.speciesCount,
      name: config.name,
      tagline: config.tagline,
      procedural: config.procedural,
    },
    { level: config.level, seed: resolvedSeed },
  );
}
