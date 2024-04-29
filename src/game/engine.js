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
import {
  fuelBonus,
  nextStreak,
  scoreCapture,
  starsForMoves,
  streakMultiplier,
} from './scoring.js';
import { deriveSeed, normalizeSeed } from './random.js';
import { getLevelConfig, normalizeLevel } from './levels.js';
import { findHintForPosition } from './solver.js';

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

/**
 * Attempts to charge the homing beam to the given colour.
 *
 * Rejections return `{ state, moved: false, reason }` with the exact
 * same state reference and no mutation. Reasons are `'not-playing'`,
 * `'invalid-color'`, `'same-color'` and `'no-capture'`.
 *
 * A valid move floods every reachable alien of that colour aboard,
 * advances the swarm streak, scores the capture, spends one fuel, pushes
 * an undo snapshot and starts a fresh event list with a `beam` event.
 *
 * When the last alien comes aboard the mission is won: the remaining
 * fuel bonus is added to the score, `winningBonus` records it, and
 * `bonus` and `won` events are appended (even if the final move also
 * emptied the fuel tank). Otherwise, reaching zero fuel marks the
 * mission lost and appends a `lost` event.
 *
 * @param {object} state Current engine state.
 * @param {number} color Species / colour id to charge the beam with.
 * @returns {{ state: object, moved: true } | { state: object, moved: false, reason: string }}
 *   Result with the next state or the unchanged rejected state.
 */
export function chooseColor(state, color) {
  if (!state || state.status !== 'playing') {
    return { state, moved: false, reason: 'not-playing' };
  }
  if (!Number.isInteger(color) || color < 0 || color >= state.speciesCount) {
    return { state, moved: false, reason: 'invalid-color' };
  }
  if (color === state.beamColor) {
    return { state, moved: false, reason: 'same-color' };
  }
  const capture = computeCapture(state.board, state.captured, color);
  if (capture.count === 0) {
    return { state, moved: false, reason: 'no-capture' };
  }
  const newStreak = nextStreak(state.streak, capture.count);
  const points = scoreCapture(capture.count, newStreak);
  const snapshot = {
    captured: state.captured,
    capturedCount: state.capturedCount,
    beamColor: state.beamColor,
    movesLeft: state.movesLeft,
    score: state.score,
    streak: state.streak,
    maxStreak: state.maxStreak,
    winningBonus: state.winningBonus,
    stats: state.stats,
    lastEvents: state.lastEvents,
  };
  const capturedCount = state.capturedCount + capture.count;
  const movesLeft = state.movesLeft - 1;
  const previousMaxStreak = Number.isFinite(state.maxStreak) ? state.maxStreak : 0;
  const maxStreak = Math.max(previousMaxStreak, newStreak);
  const stats = {
    moves: state.stats.moves + 1,
    aliens: state.stats.aliens + capture.count,
    undos: state.stats.undos,
    maxCapture: Math.max(state.stats.maxCapture, capture.count),
    maxStreak: Math.max(state.stats.maxStreak, newStreak),
  };
  let score = state.score + points;
  const events = [
    {
      type: 'beam',
      color,
      cells: capture.cells,
      count: capture.count,
      points,
      multiplier: streakMultiplier(newStreak),
      streak: newStreak,
    },
  ];
  let status = 'playing';
  let winningBonus = state.winningBonus;
  if (capturedCount === state.totalAliens) {
    status = 'won';
    const bonus = fuelBonus(movesLeft);
    score += bonus;
    winningBonus = bonus;
    events.push({ type: 'bonus', amount: bonus });
    events.push({
      type: 'won',
      level: state.level,
      score,
      movesLeft,
      stars: starsForMoves(movesLeft, state.moves),
      capturedCount,
      totalAliens: state.totalAliens,
    });
  } else if (movesLeft <= 0) {
    status = 'lost';
    events.push({
      type: 'lost',
      level: state.level,
      score,
      capturedCount,
      totalAliens: state.totalAliens,
    });
  }
  const history = Array.isArray(state.history) ? state.history : [];
  const newState = {
    ...state,
    captured: capture.captured,
    capturedCount,
    beamColor: color,
    movesLeft,
    score,
    status,
    streak: newStreak,
    maxStreak,
    winningBonus,
    history: [...history, snapshot],
    stats,
    lastEvents: events,
  };
  return { state: newState, moved: true };
}

/**
 * Undoes the most recent move while the mission is still in progress.
 *
 * Restores the captured grid, beam colour, fuel, score, streak, best
 * streak, winning bonus, statistics and status from the latest undo
 * snapshot, removes that snapshot from the history, increments the undo
 * counter and reports the restore through an `undo` event.
 *
 * @param {object} state Current engine state.
 * @returns {{ state: object, undone: true } | { state: object, undone: false, reason: string }}
 *   Result with the restored state or the unchanged rejected state.
 */
export function undoMove(state) {
  if (!state || state.status !== 'playing') {
    return { state, undone: false, reason: 'not-playing' };
  }
  const history = Array.isArray(state.history) ? state.history : [];
  if (history.length === 0) {
    return { state, undone: false, reason: 'no-history' };
  }
  const snapshot = history[history.length - 1];
  const undosBefore = state.stats && Number.isFinite(state.stats.undos) ? state.stats.undos : 0;
  const newState = {
    ...state,
    captured: snapshot.captured,
    capturedCount: snapshot.capturedCount,
    beamColor: snapshot.beamColor,
    movesLeft: snapshot.movesLeft,
    score: snapshot.score,
    streak: snapshot.streak,
    maxStreak: snapshot.maxStreak === undefined ? state.maxStreak : snapshot.maxStreak,
    winningBonus: snapshot.winningBonus === undefined ? state.winningBonus : snapshot.winningBonus,
    status: 'playing',
    history: history.slice(0, -1),
    stats: { ...snapshot.stats, undos: undosBefore + 1 },
    lastEvents: [
      {
        type: 'undo',
        beamColor: snapshot.beamColor,
        movesLeft: snapshot.movesLeft,
        score: snapshot.score,
      },
    ],
  };
  return { state: newState, undone: true };
}

/**
 * Restarts the current level from a completely fresh state.
 *
 * Campaign levels recreate their fixed board; procedural levels recreate
 * the same board from the same seed; a custom `config` may be supplied
 * to restart with different content. History, score, stats and events
 * are reset by the fresh game.
 *
 * @param {object} state Current engine state.
 * @param {{ seed?: unknown, config?: object }} [options] Optional seed or config override.
 * @returns {object} Fresh engine state for the same level.
 */
export function restartLevel(state, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const level = state && state.level !== undefined ? state.level : 1;
  const seed = opts.seed ?? (state ? state.seed : undefined);
  return createGame({ level, seed, config: opts.config });
}

/**
 * Advances to the next level with a freshly derived seed.
 *
 * The next seed defaults to `deriveSeed('next', state.seed, state.level + 1)`
 * so procedural boards vary between levels while staying deterministic.
 *
 * @param {object} state Current engine state.
 * @param {{ seed?: unknown }} [options] Optional explicit seed override.
 * @returns {object} Fresh engine state for `state.level + 1`.
 */
export function nextLevel(state, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const level = (state && state.level !== undefined ? state.level : 1) + 1;
  const seed = opts.seed ?? deriveSeed('next', state ? state.seed : 0, level);
  return createGame({ level, seed });
}

/**
 * Computes a hint for the current position.
 *
 * Returns null unless the mission is still in progress with at least one
 * stranded alien. Otherwise delegates to {@link findHintForPosition}
 * using the remaining fuel as the budget.
 *
 * @param {object} state Current engine state.
 * @param {{ maxNodes?: number }} [options] Optional solver node budget override.
 * @returns {{
 *   color: number | null,
 *   solution: number[],
 *   moves: number,
 *   feasible: boolean,
 *   optimal: boolean
 * } | null} Hint object or null.
 */
export function getHint(state, options = {}) {
  if (!state || state.status !== 'playing') {
    return null;
  }
  if (typeof state.capturedCount === 'number' && state.capturedCount >= state.totalAliens) {
    return null;
  }
  const opts = options && typeof options === 'object' ? options : {};
  return findHintForPosition(state.board, state.captured, state.beamColor, {
    movesLeft: state.movesLeft,
    maxNodes: opts.maxNodes,
  });
}

/**
 * Previews how many aliens a colour would capture without changing state.
 *
 * Returns zero captures when the mission is not in progress, the colour
 * is invalid, or the colour matches the current beam.
 *
 * @param {object} state Current engine state.
 * @param {number} color Species / colour id to preview.
 * @returns {{ count: number, cells: Array<{ row: number, col: number }> }} Preview result.
 */
export function previewMove(state, color) {
  if (!state || state.status !== 'playing') {
    return { count: 0, cells: [] };
  }
  if (!Number.isInteger(color) || color < 0 || color >= state.speciesCount) {
    return { count: 0, cells: [] };
  }
  if (color === state.beamColor) {
    return { count: 0, cells: [] };
  }
  const capture = computeCapture(state.board, state.captured, color);
  return { count: capture.count, cells: capture.cells };
}

/**
 * Returns the star rating earned by a finished mission.
 *
 * @param {object} state Current engine state.
 * @returns {number} 0 unless the mission is won, otherwise 1..3 stars.
 */
export function getStars(state) {
  if (!state || state.status !== 'won') {
    return 0;
  }
  return starsForMoves(state.movesLeft, state.moves);
}

/**
 * Convenience wrapper around {@link chooseColor} that returns only the
 * resulting state. Rejected choices return the original state reference
 * unchanged.
 *
 * @param {object} state Current engine state.
 * @param {number} color Species / colour id to charge the beam with.
 * @returns {object} Next state, or the same state when the move is rejected.
 */
export function applyColor(state, color) {
  return chooseColor(state, color).state;
}
