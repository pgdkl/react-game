import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY as CONSTANT_KEY } from '../../src/game/constants.js';
import {
  DEFAULT_PROGRESS,
  STORAGE_KEY,
  createSafeStorage,
  loadProgress,
  normalizeProgress,
  recordBestScore,
  recordResult,
  resetProgress,
  saveProgress,
} from '../../src/game/storage.js';

const createMemoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: vi.fn((key) => (data.has(key) ? data.get(key) : null)),
    setItem: vi.fn((key, value) => {
      data.set(key, String(value));
    }),
    removeItem: vi.fn((key) => {
      data.delete(key);
    }),
  };
};

const DEFAULT_SHAPE = {
  bestScore: 0,
  highestLevel: 1,
  lastPlayedLevel: 1,
  gamesWon: 0,
  totalAliensRescued: 0,
  starsByLevel: {},
};

describe('STORAGE_KEY and DEFAULT_PROGRESS', () => {
  it('re-exports the exact storage key', () => {
    expect(STORAGE_KEY).toBe('aliensGoHome.progress.v1');
    expect(STORAGE_KEY).toBe(CONSTANT_KEY);
  });

  it('is frozen and cannot be corrupted', () => {
    expect(DEFAULT_PROGRESS).toEqual(DEFAULT_SHAPE);
    expect(Object.isFrozen(DEFAULT_PROGRESS)).toBe(true);
    expect(Object.isFrozen(DEFAULT_PROGRESS.starsByLevel)).toBe(true);
    expect(() => {
      DEFAULT_PROGRESS.bestScore = 999;
    }).toThrow(TypeError);
    expect(DEFAULT_PROGRESS.bestScore).toBe(0);
  });
});

describe('createSafeStorage', () => {
  it('delegates get, set and remove to a localStorage-like object', () => {
    const raw = createMemoryStorage({ a: '1' });
    const safe = createSafeStorage(raw);
    expect(safe.get('a')).toBe('1');
    expect(safe.get('missing')).toBeNull();
    expect(safe.set('b', '2')).toBe(true);
    expect(raw.data.get('b')).toBe('2');
    expect(safe.remove('a')).toBe(true);
    expect(raw.data.has('a')).toBe(false);
    expect(safe.remove('missing')).toBe(true);
  });

  it('coerces values to strings on read and write', () => {
    const raw = createMemoryStorage();
    const safe = createSafeStorage(raw);
    expect(safe.set('n', 42)).toBe(true);
    expect(raw.data.get('n')).toBe('42');
    raw.data.set('obj', { toString: () => 'text' });
    expect(safe.get('obj')).toBe('text');
  });

  it('fails softly for undefined, null or incomplete storage', () => {
    for (const backing of [undefined, null, {}, 42, 'storage']) {
      const safe = createSafeStorage(backing);
      expect(safe.get('k')).toBeNull();
      expect(safe.set('k', 'v')).toBe(false);
      expect(safe.remove('k')).toBe(false);
    }
  });

  it('never throws when backing methods throw', () => {
    const throwing = {
      getItem: vi.fn(() => {
        throw new Error('denied');
      }),
      setItem: vi.fn(() => {
        throw new Error('quota');
      }),
      removeItem: vi.fn(() => {
        throw new Error('denied');
      }),
    };
    const safe = createSafeStorage(throwing);
    expect(safe.get('k')).toBeNull();
    expect(safe.set('k', 'v')).toBe(false);
    expect(safe.remove('k')).toBe(false);
  });
});

describe('normalizeProgress', () => {
  it('returns fresh defaults for invalid input', () => {
    for (const invalid of [null, undefined, 'text', 42, true, [], () => {}]) {
      const normalized = normalizeProgress(invalid);
      expect(normalized).toEqual(DEFAULT_SHAPE);
      expect(normalized).not.toBe(DEFAULT_PROGRESS);
      expect(normalized.starsByLevel).not.toBe(DEFAULT_PROGRESS.starsByLevel);
    }
  });

  it('keeps valid values and flattens extra keys', () => {
    const input = {
      bestScore: 1234,
      highestLevel: 7,
      lastPlayedLevel: 3,
      gamesWon: 2,
      totalAliensRescued: 456,
      starsByLevel: { 1: 3, 2: 2, 7: 1 },
      bonus: 'ignored',
      extra: { nested: true },
    };
    const normalized = normalizeProgress(input);
    expect(normalized).toEqual({
      bestScore: 1234,
      highestLevel: 7,
      lastPlayedLevel: 3,
      gamesWon: 2,
      totalAliensRescued: 456,
      starsByLevel: { 1: 3, 2: 2, 7: 1 },
    });
    expect(normalized).not.toBe(input);
    expect(normalized.starsByLevel).not.toBe(input.starsByLevel);
  });

  it('sanitises counters with flooring and non-negative fallbacks', () => {
    const normalized = normalizeProgress({
      bestScore: 99.9,
      gamesWon: -4,
      totalAliensRescued: 12.1,
      highestLevel: 3.9,
      lastPlayedLevel: 2.2,
    });
    expect(normalized.bestScore).toBe(99);
    expect(normalized.gamesWon).toBe(0);
    expect(normalized.totalAliensRescued).toBe(12);
    expect(normalized.highestLevel).toBe(3);
    expect(normalized.lastPlayedLevel).toBe(2);

    const invalidNumbers = normalizeProgress({
      bestScore: NaN,
      gamesWon: Infinity,
      totalAliensRescued: '500',
      highestLevel: -2,
      lastPlayedLevel: NaN,
    });
    expect(invalidNumbers).toEqual(DEFAULT_SHAPE);
  });

  it('caps levels at 9999 and clamps low levels to 1', () => {
    expect(normalizeProgress({ highestLevel: 9999, lastPlayedLevel: 50000 })).toMatchObject({
      highestLevel: 9999,
      lastPlayedLevel: 9999,
    });
    expect(normalizeProgress({ highestLevel: 0, lastPlayedLevel: 0.4 })).toMatchObject({
      highestLevel: 1,
      lastPlayedLevel: 1,
    });
    expect(normalizeProgress({ highestLevel: Infinity, lastPlayedLevel: -Infinity })).toMatchObject({
      highestLevel: 1,
      lastPlayedLevel: 1,
    });
  });

  it('keeps only valid starsByLevel entries', () => {
    const normalized = normalizeProgress({
      starsByLevel: {
        1: 1,
        2: 2,
        3: 3,
        0: 3,
        '-1': 2,
        '01': 2,
        '1.5': 2,
        ' 4': 2,
        '4 ': 2,
        abc: 2,
        '9999': 3,
        '10000': 3,
        5: 0,
        6: 4,
        7: -1,
        8: 2.5,
        9: '3',
        10: null,
        11: NaN,
        12: Infinity,
      },
    });
    expect(normalized.starsByLevel).toEqual({
      1: 1,
      2: 2,
      3: 3,
      9999: 3,
    });
  });

  it('replaces invalid starsByLevel containers with an empty object', () => {
    for (const invalid of [null, undefined, [], 'x', 5, true]) {
      expect(normalizeProgress({ starsByLevel: invalid }).starsByLevel).toEqual({});
    }
  });
});

describe('loadProgress and saveProgress', () => {
  it('loads defaults from missing or undefined storage', () => {
    expect(loadProgress(undefined)).toEqual(DEFAULT_SHAPE);
    expect(loadProgress(null)).toEqual(DEFAULT_SHAPE);
    expect(loadProgress(createMemoryStorage())).toEqual(DEFAULT_SHAPE);
    const first = loadProgress(undefined);
    first.starsByLevel[1] = 3;
    expect(DEFAULT_PROGRESS.starsByLevel).toEqual({});
  });

  it('loads defaults from corrupt or non-object JSON', () => {
    for (const raw of ['{bad json', '', '5', '"text"', 'null', '[]', 'true']) {
      const storage = createMemoryStorage({ [STORAGE_KEY]: raw });
      expect(loadProgress(storage)).toEqual(DEFAULT_SHAPE);
    }
  });

  it('loads and sanitises stored JSON', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        bestScore: 800.7,
        highestLevel: 4,
        lastPlayedLevel: 2,
        gamesWon: -1,
        totalAliensRescued: 25,
        starsByLevel: { 1: 3, 2: 9, 3: 2, bad: 1 },
        junk: true,
      }),
    });
    expect(loadProgress(storage)).toEqual({
      bestScore: 800,
      highestLevel: 4,
      lastPlayedLevel: 2,
      gamesWon: 0,
      totalAliensRescued: 25,
      starsByLevel: { 1: 3, 3: 2 },
    });
  });

  it('reads through pre-built safe storage facades', () => {
    const raw = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ ...DEFAULT_SHAPE, bestScore: 42 }),
    });
    const safe = createSafeStorage(raw);
    expect(loadProgress(safe).bestScore).toBe(42);
    saveProgress(safe, { ...DEFAULT_SHAPE, bestScore: 77 });
    expect(loadProgress(raw).bestScore).toBe(77);
  });

  it('returns defaults when storage methods throw', () => {
    const throwing = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
      removeItem() {
        throw new Error('blocked');
      },
    };
    expect(loadProgress(throwing)).toEqual(DEFAULT_SHAPE);
    expect(saveProgress(throwing, { bestScore: 10 })).toEqual({ ...DEFAULT_SHAPE, bestScore: 10 });
  });

  it('saves normalised progress under the exact storage key', () => {
    const storage = createMemoryStorage();
    const saved = saveProgress(storage, {
      bestScore: 50.9,
      highestLevel: 3,
      lastPlayedLevel: 2,
      gamesWon: 1.8,
      totalAliensRescued: 17,
      starsByLevel: { 1: 3, 2: 7, 3: 2 },
      junk: 'ignored',
    });
    expect(saved).toEqual({
      bestScore: 50,
      highestLevel: 3,
      lastPlayedLevel: 2,
      gamesWon: 1,
      totalAliensRescued: 17,
      starsByLevel: { 1: 3, 3: 2 },
    });
    expect(storage.setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(saved));
    expect(JSON.parse(storage.data.get(STORAGE_KEY))).toEqual(saved);
    expect(loadProgress(storage)).toEqual(saved);
  });

  it('round-trips repeated saves and never saves shared references', () => {
    const storage = createMemoryStorage();
    const input = {
      bestScore: 10,
      highestLevel: 2,
      lastPlayedLevel: 2,
      gamesWon: 1,
      totalAliensRescued: 20,
      starsByLevel: { 1: 2 },
    };
    const saved = saveProgress(storage, input);
    input.starsByLevel[1] = 3;
    expect(saved.starsByLevel[1]).toBe(2);
    expect(loadProgress(storage).starsByLevel).toEqual({ 1: 2 });
  });
});

describe('recordBestScore', () => {
  it('stores a new best score and returns the saved progress', () => {
    const storage = createMemoryStorage();
    const progress = recordBestScore(storage, 120);
    expect(progress).toEqual({ ...DEFAULT_SHAPE, bestScore: 120 });
    expect(loadProgress(storage).bestScore).toBe(120);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });

  it('keeps the existing best when the candidate is lower or equal', () => {
    const storage = createMemoryStorage();
    recordBestScore(storage, 120);
    storage.setItem.mockClear();
    expect(recordBestScore(storage, 80).bestScore).toBe(120);
    expect(recordBestScore(storage, 120).bestScore).toBe(120);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(loadProgress(storage).bestScore).toBe(120);
  });

  it('ignores negative, non-finite and non-numeric scores', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ ...DEFAULT_SHAPE, bestScore: 50 }),
    });
    for (const score of [-10, NaN, Infinity, -Infinity, undefined, null, '200', {}]) {
      expect(recordBestScore(storage, score).bestScore).toBe(50);
    }
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('floors fractional scores and preserves other progress fields', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        bestScore: 10,
        highestLevel: 4,
        lastPlayedLevel: 2,
        gamesWon: 3,
        totalAliensRescued: 88,
        starsByLevel: { 1: 3, 3: 2 },
      }),
    });
    const progress = recordBestScore(storage, 130.9);
    expect(progress).toEqual({
      bestScore: 130,
      highestLevel: 4,
      lastPlayedLevel: 2,
      gamesWon: 3,
      totalAliensRescued: 88,
      starsByLevel: { 1: 3, 3: 2 },
    });
    expect(loadProgress(storage).bestScore).toBe(130);
  });

  it('never throws with unreadable or unwritable storage', () => {
    const throwing = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
      removeItem() {
        throw new Error('blocked');
      },
    };
    expect(recordBestScore(throwing, 90)).toEqual({ ...DEFAULT_SHAPE, bestScore: 90 });
    expect(recordBestScore(undefined, 90)).toEqual({ ...DEFAULT_SHAPE, bestScore: 90 });
    expect(recordBestScore(null, 5).bestScore).toBe(5);
  });
});

describe('recordResult', () => {
  it('records a win with stars, progression and rescued aliens', () => {
    const storage = createMemoryStorage();
    const progress = recordResult(storage, {
      level: 2,
      score: 500,
      won: true,
      stars: 3,
      aliensRescued: 36,
    });
    expect(progress).toEqual({
      bestScore: 500,
      highestLevel: 3,
      lastPlayedLevel: 3,
      gamesWon: 1,
      totalAliensRescued: 36,
      starsByLevel: { 2: 3 },
    });
    expect(loadProgress(storage)).toEqual(progress);
  });

  it('records a loss without advancing level, games won or stars', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        bestScore: 500,
        highestLevel: 5,
        lastPlayedLevel: 2,
        gamesWon: 2,
        totalAliensRescued: 100,
        starsByLevel: { 2: 2 },
      }),
    });
    const progress = recordResult(storage, {
      level: 4,
      score: 200,
      won: false,
      stars: 3,
      aliensRescued: 12,
    });
    expect(progress).toEqual({
      bestScore: 500,
      highestLevel: 5,
      lastPlayedLevel: 4,
      gamesWon: 2,
      totalAliensRescued: 112,
      starsByLevel: { 2: 2 },
    });
    expect(loadProgress(storage)).toEqual(progress);
  });

  it('updates best score on a loss only when it improves', () => {
    const storage = createMemoryStorage();
    recordResult(storage, { level: 1, score: 40, won: false, aliensRescued: 5 });
    expect(loadProgress(storage).bestScore).toBe(40);
    recordResult(storage, { level: 1, score: 25, won: false, aliensRescued: 5 });
    expect(loadProgress(storage).bestScore).toBe(40);
  });

  it('advances progression from the highest unlocked level and counts wins', () => {
    const storage = createMemoryStorage();
    recordResult(storage, { level: 3, score: 300, won: true, stars: 2, aliensRescued: 50 });
    const afterReplay = recordResult(storage, {
      level: 1,
      score: 150,
      won: true,
      stars: 3,
      aliensRescued: 25,
    });
    expect(afterReplay).toEqual({
      bestScore: 300,
      highestLevel: 4,
      lastPlayedLevel: 2,
      gamesWon: 2,
      totalAliensRescued: 75,
      starsByLevel: { 1: 3, 3: 2 },
    });
    const next = recordResult(storage, { level: 4, score: 1000, won: true, stars: 1, aliensRescued: 100 });
    expect(next.highestLevel).toBe(5);
    expect(next.lastPlayedLevel).toBe(5);
    expect(next.gamesWon).toBe(3);
    expect(next.bestScore).toBe(1000);
    expect(next.starsByLevel).toEqual({ 1: 3, 3: 2, 4: 1 });
  });

  it('never downgrades stars and clamps star values to 0..3', () => {
    const storage = createMemoryStorage();
    recordResult(storage, { level: 2, score: 100, won: true, stars: 3, aliensRescued: 10 });
    expect(recordResult(storage, { level: 2, score: 100, won: true, stars: 1, aliensRescued: 10 }).starsByLevel)
      .toEqual({ 2: 3 });
    expect(recordResult(storage, { level: 2, score: 100, won: true, stars: 0, aliensRescued: 10 }).starsByLevel)
      .toEqual({ 2: 3 });
    expect(recordResult(storage, { level: 3, score: 100, won: true, stars: 9, aliensRescued: 10 }).starsByLevel)
      .toEqual({ 2: 3, 3: 3 });
    expect(recordResult(storage, { level: 4, score: 100, won: true, stars: -2, aliensRescued: 10 }).starsByLevel)
      .toEqual({ 2: 3, 3: 3 });
    expect(recordResult(storage, { level: 5, score: 100, won: true, stars: 2.9, aliensRescued: 10 }).starsByLevel)
      .toEqual({ 2: 3, 3: 3, 5: 2 });
    expect(recordResult(storage, { level: 6, score: 100, won: true, stars: NaN, aliensRescued: 10 }).starsByLevel)
      .toEqual({ 2: 3, 3: 3, 5: 2 });
  });

  it('sanitises level, score and rescued count', () => {
    const storage = createMemoryStorage();
    const progress = recordResult(storage, {
      level: 0,
      score: -50,
      won: true,
      stars: 2,
      aliensRescued: -10,
    });
    expect(progress).toEqual({
      bestScore: 0,
      highestLevel: 2,
      lastPlayedLevel: 2,
      gamesWon: 1,
      totalAliensRescued: 0,
      starsByLevel: { 1: 2 },
    });
    const fractional = recordResult(storage, {
      level: 2.9,
      score: 77.7,
      won: false,
      stars: 3,
      aliensRescued: 6.9,
    });
    expect(fractional).toEqual({
      bestScore: 77,
      highestLevel: 2,
      lastPlayedLevel: 2,
      gamesWon: 1,
      totalAliensRescued: 6,
      starsByLevel: { 1: 2 },
    });
  });

  it('caps progression at level 9999', () => {
    const storage = createMemoryStorage();
    const progress = recordResult(storage, {
      level: 9999,
      score: 100,
      won: true,
      stars: 3,
      aliensRescued: 1,
    });
    expect(progress.highestLevel).toBe(9999);
    expect(progress.lastPlayedLevel).toBe(9999);
    expect(progress.starsByLevel).toEqual({ 9999: 3 });
    const lossAtCap = recordResult(storage, { level: 50000, score: 100, won: false, aliensRescued: 0 });
    expect(lossAtCap.lastPlayedLevel).toBe(9999);
  });

  it('handles missing, null and malformed results without throwing', () => {
    const storage = createMemoryStorage();
    expect(recordResult(storage)).toEqual({ ...DEFAULT_SHAPE, lastPlayedLevel: 1 });
    expect(recordResult(storage, null)).toEqual({ ...DEFAULT_SHAPE, lastPlayedLevel: 1 });
    expect(recordResult(storage, { won: true }).gamesWon).toBe(1);
    expect(recordResult(storage, { won: true, level: NaN, aliensRescued: '9' }).highestLevel).toBe(2);
    expect(recordResult(undefined, { level: 2, score: 30, won: false }).lastPlayedLevel).toBe(2);
    const throwing = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
      removeItem() {
        throw new Error('blocked');
      },
    };
    expect(recordResult(throwing, { level: 3, score: 5, won: false }).lastPlayedLevel).toBe(3);
  });
});

describe('resetProgress', () => {
  it('removes the stored key and returns fresh defaults', () => {
    const storage = createMemoryStorage();
    recordResult(storage, { level: 2, score: 300, won: true, stars: 3, aliensRescued: 22 });
    const reset = resetProgress(storage);
    expect(reset).toEqual(DEFAULT_SHAPE);
    expect(reset).not.toBe(DEFAULT_PROGRESS);
    expect(storage.removeItem).toHaveBeenCalledWith(STORAGE_KEY);
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
    expect(loadProgress(storage)).toEqual(DEFAULT_SHAPE);
    reset.starsByLevel[1] = 3;
    expect(loadProgress(storage).starsByLevel).toEqual({});
  });

  it('works with safe facades and throwing storage', () => {
    const raw = createMemoryStorage();
    const safe = createSafeStorage(raw);
    saveProgress(safe, { ...DEFAULT_SHAPE, bestScore: 90 });
    expect(resetProgress(safe)).toEqual(DEFAULT_SHAPE);
    expect(raw.data.has(STORAGE_KEY)).toBe(false);
    const throwing = {
      removeItem() {
        throw new Error('blocked');
      },
    };
    expect(resetProgress(throwing)).toEqual(DEFAULT_SHAPE);
    expect(resetProgress(undefined)).toEqual(DEFAULT_SHAPE);
  });
});
