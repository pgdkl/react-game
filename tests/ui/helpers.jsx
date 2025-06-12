/**
 * Shared test harness for the Aliens Go Home UI suite.
 *
 * Not a test file itself: provides deterministic in-memory storage,
 * mounted-controller cleanup and small custom engine states used by the
 * win and lose flow tests.
 */

import { afterEach } from 'vitest';
import { act } from '@testing-library/react';
import { startGame } from '../../src/app.jsx';
import { STORAGE_KEY, createGame, createGameFromConfig } from '../../src/game/index.js';

const activeMounts = [];

afterEach(() => {
  while (activeMounts.length > 0) {
    const entry = activeMounts.pop();
    entry.cleanup();
  }
});

/**
 * Creates a localStorage-compatible in-memory storage object.
 *
 * @param {Record<string, string>} [initial] Initial key/value pairs.
 */
export function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    dump() {
      return Object.fromEntries(data.entries());
    },
  };
}

/**
 * Creates a storage object whose methods always throw.
 */
export function createThrowingStorage() {
  return {
    getItem() {
      throw new Error('storage read blocked');
    },
    setItem() {
      throw new Error('storage write blocked');
    },
    removeItem() {
      throw new Error('storage remove blocked');
    },
  };
}

/**
 * Serialises a complete default progress record with overrides into storage.
 *
 * @param {object} storage Storage object.
 * @param {object} [overrides] Progress fields to override.
 */
export function writeStoredProgress(storage, overrides = {}) {
  const progress = {
    bestScore: 0,
    highestLevel: 1,
    lastPlayedLevel: 1,
    gamesWon: 0,
    totalAliensRescued: 0,
    starsByLevel: {},
    ...overrides,
  };
  storage.setItem(STORAGE_KEY, JSON.stringify(progress));
  return progress;
}

/**
 * Reads and parses stored progress directly from a storage object.
 *
 * @param {object} storage Storage object.
 * @returns {object | null} Parsed progress or null.
 */
export function readStoredProgress(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Creates a custom two-by-two position where choosing species 1 wins now.
 */
export function createNearWinState() {
  return createGameFromConfig(
    {
      board: [['0', '1'], ['1', '1']],
      moves: 2,
      speciesCount: 2,
      name: 'Test Field',
      tagline: 'Tiny test field',
    },
    { level: 1 },
  );
}

/**
 * Creates a custom two-by-two position where choosing species 1 empties fuel.
 */
export function createNearLossState() {
  return createGameFromConfig(
    {
      board: ['01', '10'],
      moves: 1,
      speciesCount: 2,
      name: 'Tiny Drift',
      tagline: 'Short on fuel',
    },
    { level: 1 },
  );
}

/**
 * Mounts the game into a fresh container and registers automatic cleanup.
 *
 * @param {object} [options] `startGame` options; `storage` defaults to memory storage.
 */
export function mount(options = {}) {
  const hasStorage = Object.prototype.hasOwnProperty.call(options, 'storage');
  const storage = hasStorage ? options.storage : createMemoryStorage();
  const { storage: _ignoredStorage, ...rest } = options;
  const container = document.createElement('div');
  document.body.appendChild(container);
  let controller = null;
  act(() => {
    controller = startGame(container, { storage, ...rest });
  });
  let cleaned = false;
  const entry = {
    container,
    controller,
    storage,
    cleanup() {
      if (cleaned) {
        return;
      }
      cleaned = true;
      act(() => {
        if (controller) {
          controller.destroy();
        }
      });
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    },
  };
  activeMounts.push(entry);
  return entry;
}

/**
 * Mounts the campaign's first level already started with animations off.
 *
 * @param {object} [options] Extra `startGame` options.
 */
export function mountPlaying(options = {}) {
  return mount({
    gameState: createGame({ level: 1 }),
    animations: false,
    ...options,
  });
}

/**
 * Runs a controller call inside `act` and returns its result.
 *
 * @template T
 * @param {() => T} fn Callback invoking a controller method.
 * @returns {T} Callback result.
 */
export function callController(fn) {
  let result;
  act(() => {
    result = fn();
  });
  return result;
}

export { STORAGE_KEY };
