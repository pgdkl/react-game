import { describe, expect, it } from 'vitest';
import {
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from '../../src/game/board.js';
import {
  chooseColor,
  createGame,
  createGameFromConfig,
} from '../../src/game/engine.js';
import {
  LEVELS,
  generateProceduralLevel,
  getLevelConfig,
} from '../../src/game/levels.js';
import { normalizeSeed } from '../../src/game/random.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
};

const EMPTY_STATS = { moves: 0, aliens: 0, undos: 0, maxCapture: 0, maxStreak: 0 };

describe('createGame defaults', () => {
  it('builds the first campaign level with a complete state shape', () => {
    const state = createGame();
    const entry = LEVELS[0];
    const board = parseBoard(entry.board, entry.speciesCount);
    const captured = initialCaptured(board);
    expect(state).toEqual({
      level: 1,
      levelName: 'First Contact',
      tagline: entry.tagline,
      rows: 5,
      cols: 5,
      speciesCount: 3,
      board,
      captured,
      capturedCount: countCaptured(captured),
      totalAliens: 25,
      beamColor: 0,
      moves: 6,
      movesLeft: 6,
      score: 0,
      status: 'playing',
      streak: 0,
      maxStreak: 0,
      winningBonus: 0,
      history: [],
      seed: 1,
      rngState: 1,
      procedural: false,
      stats: EMPTY_STATS,
      lastEvents: [],
    });
    expect(state.capturedCount).toBe(3);
    expect(state.capturedCount).toBeLessThan(state.totalAliens);
  });

  it('uses the requested campaign level and matching seed default', () => {
    const state = createGame({ level: 4 });
    const entry = LEVELS[3];
    expect(state.level).toBe(4);
    expect(state.levelName).toBe(entry.name);
    expect(state.tagline).toBe(entry.tagline);
    expect(state.rows).toBe(entry.rows);
    expect(state.cols).toBe(entry.cols);
    expect(state.speciesCount).toBe(entry.speciesCount);
    expect(state.board).toEqual(parseBoard(entry.board, entry.speciesCount));
    expect(state.moves).toBe(entry.moves);
    expect(state.movesLeft).toBe(entry.moves);
    expect(state.seed).toBe(4);
    expect(state.rngState).toBe(4);
    expect(state.procedural).toBe(false);
    expect(state.beamColor).toBe(state.board[0][0]);
    expect(state.stats).toEqual(EMPTY_STATS);
    expect(state.history).toEqual([]);
    expect(state.lastEvents).toEqual([]);
  });

  it('normalises invalid and fractional levels', () => {
    for (const raw of [0, -3, NaN, Infinity, '4', null]) {
      expect(createGame({ level: raw }).level).toBe(1);
    }
    expect(createGame({ level: 2.9 }).level).toBe(2);
    expect(createGame({ level: '3' }).level).toBe(1);
  });

  it('builds deterministic procedural levels from level and seed', () => {
    const state = createGame({ level: 13, seed: 42 });
    const expected = generateProceduralLevel(13, 42);
    expect(state.level).toBe(13);
    expect(state.levelName).toBe('Drift Belt 1');
    expect(state.tagline).toBe('Endless Expedition');
    expect(state.rows).toBe(8);
    expect(state.cols).toBe(8);
    expect(state.speciesCount).toBe(6);
    expect(state.moves).toBe(16);
    expect(state.procedural).toBe(true);
    expect(state.board).toEqual(parseBoard(expected.board.map((row) => row.join('')), 6));
    expect(state.seed).toBe(42);
    expect(state.rngState).toBe(42);
    expect(createGame({ level: 13, seed: 42 })).toEqual(state);
    expect(createGame({ level: 13, seed: 43 }).board).not.toEqual(state.board);
  });

  it('derives the default procedural seed from the level and accepts string seeds', () => {
    const byLevel = createGame({ level: 14 });
    const explicit = createGame({ level: 14, seed: normalizeSeed(14) });
    expect(byLevel).toEqual(explicit);
    expect(byLevel.levelName).toBe('Nova Reach 2');
    const named = createGame({ level: 14.7, seed: 'abc' });
    expect(named.level).toBe(14);
    expect(named.seed).toBe(normalizeSeed('abc'));
    expect(named.board).toEqual(generateProceduralLevel(14, normalizeSeed('abc')).board);
  });
});

describe('createGameFromConfig', () => {
  it('creates a custom game with sensible defaults', () => {
    const state = createGameFromConfig({ board: ['011', '022'], moves: 3 });
    expect(state.level).toBe(1);
    expect(state.levelName).toBe('Level 1');
    expect(state.tagline).toBe('');
    expect(state.rows).toBe(2);
    expect(state.cols).toBe(3);
    expect(state.speciesCount).toBe(3);
    expect(state.board).toEqual([
      [0, 1, 1],
      [0, 2, 2],
    ]);
    expect(state.captured).toEqual([
      [true, false, false],
      [true, false, false],
    ]);
    expect(state.capturedCount).toBe(2);
    expect(state.totalAliens).toBe(6);
    expect(state.beamColor).toBe(0);
    expect(state.moves).toBe(3);
    expect(state.movesLeft).toBe(3);
    expect(state.score).toBe(0);
    expect(state.status).toBe('playing');
    expect(state.streak).toBe(0);
    expect(state.maxStreak).toBe(0);
    expect(state.winningBonus).toBe(0);
    expect(state.history).toEqual([]);
    expect(state.seed).toBe(1);
    expect(state.rngState).toBe(1);
    expect(state.procedural).toBe(false);
    expect(state.stats).toEqual(EMPTY_STATS);
    expect(state.lastEvents).toEqual([]);
  });

  it('honours explicit options, aliases and metadata', () => {
    const state = createGameFromConfig(
      {
        board: [['0', 1], ['2', '3']],
        moves: 9,
        speciesCount: 4,
        name: 'Custom Run',
        tagline: 'A test mission',
        procedural: true,
      },
      { level: 5, seed: 'xyz' },
    );
    expect(state.level).toBe(5);
    expect(state.levelName).toBe('Custom Run');
    expect(state.tagline).toBe('A test mission');
    expect(state.speciesCount).toBe(4);
    expect(state.board).toEqual([
      [0, 1],
      [2, 3],
    ]);
    expect(state.seed).toBe(normalizeSeed('xyz'));
    expect(state.rngState).toBe(normalizeSeed('xyz'));
    expect(state.procedural).toBe(true);
    expect(state.moves).toBe(9);

    const aliased = createGameFromConfig(
      { board: ['01', '10'], levelName: 'Alias Level' },
      { level: 2.8 },
    );
    expect(aliased.level).toBe(2);
    expect(aliased.levelName).toBe('Alias Level');
    expect(aliased.speciesCount).toBe(2);
    expect(aliased.moves).toBe(4);
    expect(aliased.seed).toBe(2);
  });

  it('delegates through createGame when config is supplied', () => {
    const state = createGame({
      level: 6,
      seed: 77,
      config: { board: ['010', '101'], moves: 4, name: 'Delegated' },
    });
    expect(state.level).toBe(6);
    expect(state.levelName).toBe('Delegated');
    expect(state.moves).toBe(4);
    expect(state.seed).toBe(77);
    expect(state.board).toEqual([
      [0, 1, 0],
      [1, 0, 1],
    ]);
  });

  it('supports single-species boards when speciesCount is explicit', () => {
    const state = createGameFromConfig({ board: ['000', '000'], speciesCount: 1, moves: 2 });
    expect(state.speciesCount).toBe(1);
    expect(state.capturedCount).toBe(6);
    expect(state.status).toBe('playing');
    expect(chooseColor(state, 0)).toEqual({ state, moved: false, reason: 'same-color' });
  });

  it('parses fresh arrays and never mutates frozen config input', () => {
    const config = deepFreeze({ board: ['012', '120'], moves: 5, name: 'Frozen' });
    const state = createGameFromConfig(config, deepFreeze({ level: 2, seed: 9 }));
    expect(state.board).toEqual([
      [0, 1, 2],
      [1, 2, 0],
    ]);
    expect(state.seed).toBe(9);
    expect(state.board).not.toBe(config.board);
  });

  it('throws TypeError for missing or malformed configs', () => {
    expect(() => createGameFromConfig()).toThrow(TypeError);
    expect(() => createGameFromConfig(null)).toThrow(TypeError);
    expect(() => createGameFromConfig('board')).toThrow(TypeError);
    expect(() => createGameFromConfig({})).toThrow(TypeError);
    expect(() => createGameFromConfig({ board: '011' })).toThrow(TypeError);
    expect(() => createGameFromConfig({ board: [] })).toThrow(TypeError);
    expect(() => createGameFromConfig({ board: ['01', '1'] })).toThrow(TypeError);
    expect(() => createGameFromConfig({ board: [['0', 'a']] })).toThrow(RangeError);
  });

  it('throws RangeError for invalid species counts, colours and moves', () => {
    expect(() => createGameFromConfig({ board: ['01'], speciesCount: 0 })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], speciesCount: 7 })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], speciesCount: 2.5 })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], speciesCount: '2' })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], speciesCount: null })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['012'], speciesCount: 2 })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], moves: 0 })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], moves: -2 })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], moves: 1.5 })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], moves: '3' })).toThrow(RangeError);
    expect(() => createGameFromConfig({ board: ['01'], moves: NaN })).toThrow(RangeError);
  });
});

describe('chooseColor rejections', () => {
  const board = parseBoard(['0102', '1010', '0101'], 3);
  const base = createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 5 });

  it('rejects moves when the mission is not in progress', () => {
    for (const status of ['won', 'lost', 'paused', undefined]) {
      const state = deepFreeze({ ...base, status });
      const result = chooseColor(state, -5);
      expect(result).toEqual({ state, moved: false, reason: 'not-playing' });
      expect(result.state).toBe(state);
    }
    expect(chooseColor(null, 0)).toEqual({ state: null, moved: false, reason: 'not-playing' });
    expect(chooseColor(undefined, 0)).toEqual({ state: undefined, moved: false, reason: 'not-playing' });
  });

  it('rejects invalid colour values', () => {
    const snapshot = JSON.parse(JSON.stringify(base));
    for (const color of [-1, 3, 6, 99, 1.5, NaN, Infinity, '1', null, undefined, {}, true]) {
      const result = chooseColor(base, color);
      expect(result.moved).toBe(false);
      expect(result.reason).toBe('invalid-color');
      expect(result.state).toBe(base);
    }
    expect(base).toEqual(snapshot);
  });

  it('rejects charging the beam to its current colour', () => {
    const result = chooseColor(base, base.beamColor);
    expect(result).toEqual({ state: base, moved: false, reason: 'same-color' });
    expect(result.state).toBe(base);
  });

  it('rejects colours that would capture no aliens', () => {
    expect(computeCapture(board, base.captured, 2).count).toBe(0);
    const snapshot = JSON.parse(JSON.stringify(base));
    const result = chooseColor(base, 2);
    expect(result).toEqual({ state: base, moved: false, reason: 'no-capture' });
    expect(result.state).toBe(base);
    expect(base).toEqual(snapshot);
  });

  it('checks rejection reasons in priority order', () => {
    const ended = { ...base, status: 'won' };
    expect(chooseColor(ended, 'bad').reason).toBe('not-playing');
    expect(chooseColor(base, 'bad').reason).toBe('invalid-color');
    expect(chooseColor(base, base.beamColor).reason).toBe('same-color');
  });

  it('never mutates frozen state on rejection', () => {
    const frozen = deepFreeze(createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 5 }));
    const before = JSON.stringify(frozen);
    chooseColor(frozen, 2);
    chooseColor(frozen, -1);
    chooseColor(frozen, 0);
    expect(JSON.stringify(frozen)).toBe(before);
  });
});
