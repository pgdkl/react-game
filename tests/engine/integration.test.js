import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as engine from '../../src/game/index.js';

const createMemoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
};

const PUBLIC_NAMES = [
  // constants
  'ROWS',
  'COLS',
  'DEFAULT_SEED',
  'STORAGE_KEY',
  'MAX_MULTIPLIER',
  'SWARM_MIN',
  'BASE_POINTS_PER_ALIEN',
  'SWARM_BONUS_PER_EXTRA',
  'FUEL_BONUS_PER_MOVE',
  'THREE_STAR_RATIO',
  'TWO_STAR_RATIO',
  'MIN_SPECIES',
  'MAX_SPECIES',
  'SPECIES',
  // random
  'nextRandom',
  'randomInt',
  'normalizeSeed',
  'deriveSeed',
  'normalizeRngState',
  // board
  'parseBoard',
  'cloneGrid',
  'initialCaptured',
  'computeCapture',
  'countCaptured',
  // scoring
  'streakMultiplier',
  'nextStreak',
  'scoreCapture',
  'fuelBonus',
  'starsForMoves',
  // solver
  'solveOptimal',
  'greedySolution',
  'findHintForPosition',
  // levels
  'LEVELS',
  'isCampaignLevel',
  'normalizeLevel',
  'generateProceduralLevel',
  'getLevelConfig',
  'getProceduralRoute',
  // engine
  'createGameFromConfig',
  'createGame',
  'chooseColor',
  'applyColor',
  'undoMove',
  'restartLevel',
  'nextLevel',
  'getHint',
  'previewMove',
  'getStars',
  // storage
  'DEFAULT_PROGRESS',
  'createSafeStorage',
  'normalizeProgress',
  'loadProgress',
  'saveProgress',
  'recordBestScore',
  'recordResult',
  'resetProgress',
];

const PUBLIC_FUNCTIONS = [
  'nextRandom',
  'randomInt',
  'normalizeSeed',
  'deriveSeed',
  'normalizeRngState',
  'parseBoard',
  'cloneGrid',
  'initialCaptured',
  'computeCapture',
  'countCaptured',
  'streakMultiplier',
  'nextStreak',
  'scoreCapture',
  'fuelBonus',
  'starsForMoves',
  'solveOptimal',
  'greedySolution',
  'findHintForPosition',
  'isCampaignLevel',
  'normalizeLevel',
  'generateProceduralLevel',
  'getLevelConfig',
  'getProceduralRoute',
  'createGameFromConfig',
  'createGame',
  'chooseColor',
  'applyColor',
  'undoMove',
  'restartLevel',
  'nextLevel',
  'getHint',
  'previewMove',
  'getStars',
  'createSafeStorage',
  'normalizeProgress',
  'loadProgress',
  'saveProgress',
  'recordBestScore',
  'recordResult',
  'resetProgress',
];

describe('public barrel exports', () => {
  it('exposes every documented function and constant', () => {
    for (const name of PUBLIC_NAMES) {
      expect(engine[name], `missing export ${name}`).toBeDefined();
    }
    for (const name of PUBLIC_FUNCTIONS) {
      expect(typeof engine[name], `${name} should be a function`).toBe('function');
    }
  });

  it('exposes consistent constants and frozen shared structures', () => {
    expect(engine.ROWS).toBe(9);
    expect(engine.COLS).toBe(9);
    expect(engine.STORAGE_KEY).toBe('aliensGoHome.progress.v1');
    expect(engine.MAX_MULTIPLIER).toBe(5);
    expect(engine.SWARM_MIN).toBe(2);
    expect(engine.MIN_SPECIES).toBe(3);
    expect(engine.MAX_SPECIES).toBe(6);
    expect(engine.DEFAULT_SEED).toBe(2654435761);
    expect(engine.DEFAULT_PROGRESS.bestScore).toBe(0);
    expect(engine.DEFAULT_PROGRESS.highestLevel).toBe(1);
    expect(Object.isFrozen(engine.SPECIES)).toBe(true);
    expect(engine.SPECIES).toHaveLength(6);
    expect(Object.isFrozen(engine.LEVELS)).toBe(true);
    expect(engine.LEVELS).toHaveLength(12);
    expect(Object.isFrozen(engine.DEFAULT_PROGRESS)).toBe(true);
    expect(Object.isFrozen(engine.DEFAULT_PROGRESS.starsByLevel)).toBe(true);
  });
});

describe('representative engine flow through the barrel', () => {
  it('plays a campaign level from hint to win and persists the result', () => {
    const storage = createMemoryStorage();
    const start = engine.createGame({ level: 1 });
    const hint = engine.getHint(start);
    expect(hint).not.toBeNull();
    expect(hint.optimal).toBe(true);
    expect(hint.moves).toBe(3);

    const first = engine.chooseColor(start, hint.color);
    expect(first.moved).toBe(true);
    let state = first.state;
    expect(engine.previewMove(start, hint.color).count).toBe(first.state.lastEvents[0].count);

    const midProgress = engine.recordBestScore(storage, state.score);
    expect(midProgress.bestScore).toBe(state.score);

    for (const color of hint.solution.slice(1)) {
      state = engine.applyColor(state, color);
    }
    expect(state.status).toBe('won');
    expect(state.capturedCount).toBe(25);
    expect(engine.getStars(state)).toBeGreaterThanOrEqual(1);
    expect(engine.getHint(state)).toBeNull();

    const stars = engine.getStars(state);
    const saved = engine.recordResult(storage, {
      level: state.level,
      score: state.score,
      won: true,
      stars,
      aliensRescued: state.stats.aliens,
    });
    expect(saved.gamesWon).toBe(1);
    expect(saved.highestLevel).toBe(2);
    expect(saved.lastPlayedLevel).toBe(2);
    expect(saved.bestScore).toBe(state.score);
    expect(saved.starsByLevel).toEqual({ 1: stars });
    expect(saved.totalAliensRescued).toBe(state.stats.aliens);
    expect(engine.loadProgress(storage)).toEqual(saved);
    expect(JSON.parse(storage.data.get(engine.STORAGE_KEY))).toEqual(saved);

    const next = engine.nextLevel(state);
    expect(next.level).toBe(2);
    expect(next.levelName).toBe('Moonbeam');
    expect(next.status).toBe('playing');
    expect(engine.getHint(next).optimal).toBe(true);
  });

  it('supports undo, restart and applyColor through the barrel', () => {
    const start = engine.createGame({ level: 3 });
    const hint = engine.getHint(start);
    const moved = engine.applyColor(start, hint.color);
    expect(moved).not.toBe(start);
    expect(moved.history).toHaveLength(1);
    expect(engine.applyColor(start, start.beamColor)).toBe(start);
    expect(engine.applyColor(start, -1)).toBe(start);

    const undone = engine.undoMove(moved);
    expect(undone.undone).toBe(true);
    expect(undone.state.score).toBe(0);
    expect(undone.state.movesLeft).toBe(start.moves);
    expect(engine.undoMove(undone.state).reason).toBe('no-history');

    const restarted = engine.restartLevel(moved);
    expect(restarted).toEqual(start);

    const custom = engine.createGameFromConfig({ board: ['011', '022'], moves: 4 });
    expect(engine.applyColor(custom, 1).lastEvents[0].count).toBe(2);
  });

  it('handles procedural games and progress reset through the barrel', () => {
    const storage = createMemoryStorage();
    const first = engine.createGame({ level: 13, seed: 'flow' });
    const second = engine.createGame({ level: 13, seed: 'flow' });
    expect(second).toEqual(first);
    expect(first.procedural).toBe(true);

    const preview = engine.previewMove(first, engine.getHint(first).color);
    expect(preview.count).toBeGreaterThan(0);

    engine.recordResult(storage, {
      level: 13,
      score: 400,
      won: true,
      stars: 3,
      aliensRescued: 40,
    });
    expect(engine.loadProgress(storage).starsByLevel).toEqual({ 13: 3 });
    const cleared = engine.resetProgress(storage);
    expect(cleared).toEqual({
      bestScore: 0,
      highestLevel: 1,
      lastPlayedLevel: 1,
      gamesWon: 0,
      totalAliensRescued: 0,
      starsByLevel: {},
    });
    expect(storage.data.has(engine.STORAGE_KEY)).toBe(false);
  });

  it('supports direct helper calls re-exported from every module', () => {
    const board = engine.parseBoard(['011', '022'], 3);
    const captured = engine.initialCaptured(board);
    expect(engine.countCaptured(captured)).toBe(2);
    const capture = engine.computeCapture(board, captured, 1);
    expect(capture.count).toBe(2);
    expect(engine.cloneGrid(board)).toEqual(board);
    expect(engine.SPECIES[1].name).toBe('Blip');
    expect(engine.solveOptimal(board, captured, 0)).toEqual({
      solution: [1, 2],
      moves: 2,
      optimal: true,
      nodes: 2,
    });
    expect(engine.greedySolution(board, captured, 0)).toEqual({ solution: [1, 2], moves: 2 });
    expect(engine.findHintForPosition(board, captured, 0, { movesLeft: 2 }).optimal).toBe(true);
    expect(engine.nextRandom(1).state).toBe(1015568748);
    expect(engine.deriveSeed('a')).toBe(engine.deriveSeed('a'));
  });
});

describe('engine source hygiene', () => {
  const gameDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/game');
  const files = readdirSync(gameDir).filter((name) => name.endsWith('.js')).sort();
  const sources = files.map((name) => ({
    name,
    text: readFileSync(path.join(gameDir, name), 'utf8'),
  }));

  it('contains exactly the nine documented engine modules', () => {
    expect(files).toEqual([
      'board.js',
      'constants.js',
      'engine.js',
      'index.js',
      'levels.js',
      'random.js',
      'scoring.js',
      'solver.js',
      'storage.js',
    ]);
  });

  it('never calls Math.random or reads the clock', () => {
    for (const { name, text } of sources) {
      expect(text, name).not.toMatch(/Math\.random\s*\(/);
      expect(text, name).not.toMatch(/\bDate\b/);
      expect(text, name).not.toMatch(/performance\.now/);
      expect(text, name).not.toMatch(/setTimeout|setInterval/);
    }
  });

  it('has no runtime dependencies beyond relative engine modules', () => {
    for (const { name, text } of sources) {
      const specifiers = [];
      for (const match of text.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        specifiers.push(match[1]);
      }
      for (const match of text.matchAll(/import\s+['"]([^'"]+)['"]/g)) {
        specifiers.push(match[1]);
      }
      for (const specifier of specifiers) {
        expect(specifier, `${name} imports ${specifier}`).toMatch(/^\.\/[a-z]+\.js$/);
      }
    }
  });

  it('keeps a consistent JSDoc, single-quote and two-space style', () => {
    for (const { name, text } of sources) {
      expect(text, name).toContain('/**');
      expect(text, name).not.toContain('\t');
      expect(text, name).not.toMatch(/"/);
      const lines = text.split('\n');
      for (const line of lines) {
        if (line.trimStart().startsWith('*')) {
          continue;
        }
        const indent = line.match(/^ */)[0].length;
        expect(indent % 2, `${name}: ${line}`).toBe(0);
      }
    }
  });
});
