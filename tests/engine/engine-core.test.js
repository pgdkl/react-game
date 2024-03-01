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

describe('chooseColor valid moves', () => {
  it('applies a capturing move with scoring, stats, snapshot and beam event', () => {
    const initial = createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 5 });
    const frozen = deepFreeze(initial);
    const result = chooseColor(frozen, 1);
    expect(result.moved).toBe(true);
    const next = result.state;
    expect(next).not.toBe(frozen);

    expect(next.capturedCount).toBe(3);
    expect(next.captured).toEqual([
      [true, true, false, false],
      [true, false, false, false],
      [false, false, false, false],
    ]);
    expect(next.beamColor).toBe(1);
    expect(next.movesLeft).toBe(4);
    expect(next.score).toBe(50);
    expect(next.streak).toBe(1);
    expect(next.maxStreak).toBe(1);
    expect(next.winningBonus).toBe(0);
    expect(next.status).toBe('playing');
    expect(next.stats).toEqual({ moves: 1, aliens: 2, undos: 0, maxCapture: 2, maxStreak: 1 });
    expect(next.lastEvents).toEqual([
      {
        type: 'beam',
        color: 1,
        cells: [
          { row: 0, col: 1 },
          { row: 1, col: 0 },
        ],
        count: 2,
        points: 50,
        multiplier: 2,
        streak: 1,
      },
    ]);
    expect(next.history).toHaveLength(1);
    expect(next.history[0]).toEqual({
      captured: initial.captured,
      capturedCount: initial.capturedCount,
      beamColor: initial.beamColor,
      movesLeft: initial.movesLeft,
      score: initial.score,
      streak: initial.streak,
      maxStreak: initial.maxStreak,
      winningBonus: initial.winningBonus,
      stats: initial.stats,
      lastEvents: initial.lastEvents,
    });
    expect(next.history).not.toBe(frozen.history);

    // Unchanged fields and references.
    expect(next.board).toBe(frozen.board);
    expect(next.level).toBe(frozen.level);
    expect(next.levelName).toBe(frozen.levelName);
    expect(next.tagline).toBe(frozen.tagline);
    expect(next.rows).toBe(frozen.rows);
    expect(next.cols).toBe(frozen.cols);
    expect(next.speciesCount).toBe(frozen.speciesCount);
    expect(next.moves).toBe(frozen.moves);
    expect(next.totalAliens).toBe(frozen.totalAliens);
    expect(next.seed).toBe(frozen.seed);
    expect(next.rngState).toBe(frozen.rngState);
    expect(next.procedural).toBe(frozen.procedural);

    // Frozen input was not mutated.
    expect(frozen.capturedCount).toBe(1);
    expect(frozen.movesLeft).toBe(5);
    expect(frozen.score).toBe(0);
    expect(frozen.history).toEqual([]);
    expect(frozen.stats).toEqual(EMPTY_STATS);
  });

  it('builds consecutive swarm streaks with multipliers and capture points', () => {
    let state = createGameFromConfig({ board: ['01111', '01222', '01233', '03332', '00002'], moves: 8 });
    const counts = [];
    const points = [];
    const streaks = [];
    const multipliers = [];
    const statuses = [];
    for (const color of [1, 2, 3]) {
      const result = chooseColor(state, color);
      expect(result.moved).toBe(true);
      state = result.state;
      const beam = state.lastEvents[0];
      expect(beam.type).toBe('beam');
      expect(beam.color).toBe(color);
      counts.push(beam.count);
      points.push(beam.points);
      streaks.push(beam.streak);
      multipliers.push(beam.multiplier);
      statuses.push(state.status);
    }
    expect(counts).toEqual([6, 6, 5]);
    expect(streaks).toEqual([1, 2, 3]);
    expect(multipliers).toEqual([2, 3, 4]);
    expect(points).toEqual([170, 255, 280]);
    expect(statuses).toEqual(['playing', 'playing', 'won']);
    expect(state.score).toBe(830);
    expect(state.winningBonus).toBe(125);
    expect(state.streak).toBe(3);
    expect(state.maxStreak).toBe(3);
    expect(state.capturedCount).toBe(25);
    expect(state.movesLeft).toBe(5);
    expect(state.history).toHaveLength(3);
    expect(state.stats).toEqual({ moves: 3, aliens: 17, undos: 0, maxCapture: 6, maxStreak: 3 });
    expect(state.lastEvents.map((event) => event.type)).toEqual(['beam', 'bonus', 'won']);
  });

  it('resets the streak on a single capture while keeping the best streak', () => {
    let state = createGameFromConfig({ board: ['012', '102', '222'], moves: 5 });
    const first = chooseColor(state, 1);
    state = first.state;
    expect(state.streak).toBe(1);
    expect(state.score).toBe(50);
    const second = chooseColor(state, 2);
    state = second.state;
    expect(state.lastEvents[0]).toMatchObject({ count: 5, points: 210, multiplier: 3, streak: 2 });
    expect(state.score).toBe(260);
    const third = chooseColor(state, 0);
    state = third.state;
    expect(state.lastEvents[0]).toMatchObject({ count: 1, points: 10, multiplier: 1, streak: 0 });
    expect(state.streak).toBe(0);
    expect(state.maxStreak).toBe(2);
    expect(state.stats.maxStreak).toBe(2);
    expect(state.stats.maxCapture).toBe(5);
    expect(state.status).toBe('won');
    expect(state.winningBonus).toBe(50);
    expect(state.score).toBe(320);
    expect(state.lastEvents).toEqual([
      {
        type: 'beam',
        color: 0,
        cells: [{ row: 1, col: 1 }],
        count: 1,
        points: 10,
        multiplier: 1,
        streak: 0,
      },
      { type: 'bonus', amount: 50 },
      {
        type: 'won',
        level: 1,
        score: 320,
        movesLeft: 2,
        stars: 3,
        capturedCount: 9,
        totalAliens: 9,
      },
    ]);
  });

  it('keeps snapshots chained and the board reference stable across moves', () => {
    const start = createGameFromConfig({ board: ['01110', '01222', '01233', '03330', '00000'], moves: 8 });
    const one = chooseColor(start, 1).state;
    const two = chooseColor(one, 2).state;
    expect(two.history).toHaveLength(2);
    expect(two.history[0]).toBe(one.history[0]);
    expect(two.history[1].captured).toBe(one.captured);
    expect(two.history[1].capturedCount).toBe(one.capturedCount);
    expect(two.history[1].beamColor).toBe(1);
    expect(two.history[1].movesLeft).toBe(one.movesLeft);
    expect(two.history[1].score).toBe(one.score);
    expect(two.history[1].stats).toBe(one.stats);
    expect(two.board).toBe(start.board);
    expect(two.lastEvents).not.toBe(one.lastEvents);
    expect(one.lastEvents).toHaveLength(1);
    expect(two.capturedCount).toBe(19);
  });
});

describe('chooseColor outcomes', () => {
  it('loses when fuel runs out with aliens still stranded', () => {
    const initial = createGameFromConfig({ board: ['0102', '1010', '0101'], moves: 1 });
    const result = chooseColor(initial, 1);
    expect(result.moved).toBe(true);
    const state = result.state;
    expect(state.status).toBe('lost');
    expect(state.movesLeft).toBe(0);
    expect(state.capturedCount).toBe(3);
    expect(state.score).toBe(50);
    expect(state.winningBonus).toBe(0);
    expect(state.streak).toBe(1);
    expect(state.lastEvents).toEqual([
      {
        type: 'beam',
        color: 1,
        cells: [
          { row: 0, col: 1 },
          { row: 1, col: 0 },
        ],
        count: 2,
        points: 50,
        multiplier: 2,
        streak: 1,
      },
      { type: 'lost', level: 1, score: 50, capturedCount: 3, totalAliens: 12 },
    ]);
    expect(chooseColor(state, 2)).toEqual({ state, moved: false, reason: 'not-playing' });
  });

  it('wins with a fuel bonus when moves remain', () => {
    const initial = createGameFromConfig({ board: ['011', '022'], moves: 5 });
    const first = chooseColor(initial, 1).state;
    const second = chooseColor(first, 2).state;
    expect(second.status).toBe('won');
    expect(second.capturedCount).toBe(6);
    expect(second.movesLeft).toBe(3);
    expect(second.score).toBe(200);
    expect(second.winningBonus).toBe(75);
    expect(second.lastEvents).toEqual([
      {
        type: 'beam',
        color: 2,
        cells: [
          { row: 1, col: 1 },
          { row: 1, col: 2 },
        ],
        count: 2,
        points: 75,
        multiplier: 3,
        streak: 2,
      },
      { type: 'bonus', amount: 75 },
      {
        type: 'won',
        level: 1,
        score: 200,
        movesLeft: 3,
        stars: 3,
        capturedCount: 6,
        totalAliens: 6,
      },
    ]);
  });

  it('wins even when the final capture empties the fuel tank', () => {
    const initial = createGameFromConfig({ board: ['01', '11'], moves: 1 });
    const result = chooseColor(initial, 1);
    const state = result.state;
    expect(state.status).toBe('won');
    expect(state.movesLeft).toBe(0);
    expect(state.capturedCount).toBe(4);
    expect(state.score).toBe(80);
    expect(state.winningBonus).toBe(0);
    expect(state.lastEvents[1]).toEqual({ type: 'bonus', amount: 0 });
    expect(state.lastEvents[2]).toEqual({
      type: 'won',
      level: 1,
      score: 80,
      movesLeft: 0,
      stars: 1,
      capturedCount: 4,
      totalAliens: 4,
    });
    expect(state.lastEvents.map((event) => event.type)).toEqual(['beam', 'bonus', 'won']);
  });

  it('caps the multiplier at five for a fourth consecutive swarm and carries metadata', () => {
    const initial = createGameFromConfig(
      {
        board: ['011111', '012222', '012333', '022344', '003344'],
        moves: 10,
        name: 'Long Swarm',
        speciesCount: 5,
      },
      { level: 7 },
    );
    expect(initial.rows).toBe(5);
    expect(initial.cols).toBe(6);
    expect(initial.capturedCount).toBe(6);
    let state = initial;
    const expectedPoints = [200, 300, 340, 275];
    const expectedMultipliers = [2, 3, 4, 5];
    const expectedCounts = [7, 7, 6, 4];
    [1, 2, 3, 4].forEach((color, index) => {
      state = chooseColor(state, color).state;
      expect(state.lastEvents[0].count).toBe(expectedCounts[index]);
      expect(state.lastEvents[0].multiplier).toBe(expectedMultipliers[index]);
      expect(state.lastEvents[0].points).toBe(expectedPoints[index]);
      expect(state.streak).toBe(index + 1);
    });
    expect(state.level).toBe(7);
    expect(state.levelName).toBe('Long Swarm');
    expect(state.status).toBe('won');
    expect(state.capturedCount).toBe(30);
    expect(state.score).toBe(1265);
    expect(state.winningBonus).toBe(150);
    expect(state.movesLeft).toBe(6);
    expect(state.maxStreak).toBe(4);
    expect(state.stats).toEqual({ moves: 4, aliens: 24, undos: 0, maxCapture: 7, maxStreak: 4 });
    expect(state.lastEvents[1]).toEqual({ type: 'bonus', amount: 150 });
    expect(state.lastEvents[2]).toMatchObject({
      type: 'won',
      level: 7,
      score: 1265,
      movesLeft: 6,
      stars: 3,
      capturedCount: 30,
      totalAliens: 30,
    });
  });

  it('does not mutate deeply frozen state and reuses unchanged references', () => {
    const start = deepFreeze(createGameFromConfig({ board: ['011', '022'], moves: 4 }));
    const before = JSON.stringify(start);
    const one = chooseColor(start, 1).state;
    expect(JSON.stringify(start)).toBe(before);
    expect(one.board).toBe(start.board);
    expect(one.history[0].captured).toBe(start.captured);
    deepFreeze(one);
    const two = chooseColor(one, 2);
    expect(two.moved).toBe(true);
    expect(two.state.status).toBe('won');
    expect(two.state.winningBonus).toBe(50);
  });
});
