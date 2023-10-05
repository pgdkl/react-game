import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY as CONSTANT_KEY } from '../../src/game/constants.js';
import {
  DEFAULT_PROGRESS,
  STORAGE_KEY,
  createSafeStorage,
  loadProgress,
  normalizeProgress,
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
