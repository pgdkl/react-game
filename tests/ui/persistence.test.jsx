import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  STORAGE_KEY,
  callController,
  createMemoryStorage,
  createNearLossState,
  createNearWinState,
  createThrowingStorage,
  mount,
  mountPlaying,
  readStoredProgress,
} from './helpers.jsx';

describe('persistence and remounting', () => {
  it('after a win, a fresh mount shows updated progress and Continue Level 2', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const first = mount({ gameState: createNearWinState(), animations: false, storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }));
    expect(readStoredProgress(storage)).toMatchObject({ gamesWon: 1, highestLevel: 2, bestScore: 105 });
    first.cleanup();

    const second = mount({ storage, animations: false });
    const { container, controller } = second;
    expect(container.querySelector('[data-overlay="start"]')).not.toBeNull();
    expect(container.querySelector('[data-stat="start-best"]').textContent).toBe('105');
    expect(container.querySelector('[data-stat="start-highest"]').textContent).toBe('2');
    expect(container.querySelector('[data-stat="start-rescued"]').textContent).toBe('3');
    expect(screen.getByRole('button', { name: 'Continue Level 2' })).toHaveAttribute('data-action', 'play');
    expect(screen.getByRole('button', { name: 'Start from Level 1' })).toHaveAttribute('data-action', 'start-level-1');
    expect(controller.getEngineState().level).toBe(2);
    expect(controller.getEngineState().levelName).toBe('Moonbeam');
    expect(controller.getProgress()).toMatchObject({ bestScore: 105, highestLevel: 2, gamesWon: 1 });

    await user.click(screen.getByRole('button', { name: 'Continue Level 2' }));
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(controller.getEngineState().level).toBe(2);
    expect(controller.getEngineState().movesLeft).toBe(7);
    expect(controller.getEngineState().score).toBe(0);
    expect(container.querySelector('[data-hud="level-name"]').textContent).toBe('Moonbeam');
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('105');
    expect(document.activeElement.classList.contains('species-button')).toBe(true);
  });

  it('keeps a live best score from an unfinished session across remounts', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const first = mountPlaying({ storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
    expect(readStoredProgress(storage)).toMatchObject({
      bestScore: 110,
      highestLevel: 1,
      gamesWon: 0,
      totalAliensRescued: 0,
    });
    first.cleanup();

    const second = mount({ storage, animations: false });
    expect(second.container.querySelector('[data-stat="start-best"]').textContent).toBe('110');
    expect(second.container.querySelector('[data-stat="start-highest"]').textContent).toBe('1');
    expect(second.container.querySelector('[data-stat="start-rescued"]').textContent).toBe('0');
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(second.container.querySelector('[data-action="start-level-1"]')).toBeNull();
    expect(second.controller.getProgress().bestScore).toBe(110);
    expect(second.controller.getEngineState().level).toBe(1);
  });

  it('after a loss, a fresh mount keeps best score and rescued count at level 1', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const first = mount({ gameState: createNearLossState(), animations: false, storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 2 aliens' }));
    expect(readStoredProgress(storage)).toMatchObject({
      bestScore: 50,
      highestLevel: 1,
      lastPlayedLevel: 1,
      gamesWon: 0,
      totalAliensRescued: 2,
    });
    first.cleanup();

    const second = mount({ storage, animations: false });
    expect(second.container.querySelector('[data-stat="start-best"]').textContent).toBe('50');
    expect(second.container.querySelector('[data-stat="start-highest"]').textContent).toBe('1');
    expect(second.container.querySelector('[data-stat="start-rescued"]').textContent).toBe('2');
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(second.container.querySelector('[data-action="start-level-1"]')).toBeNull();
    expect(second.controller.getEngineState().level).toBe(1);
  });

  it('recovers from corrupt JSON and sanitises malformed progress fields', () => {
    const corruptStorage = createMemoryStorage();
    corruptStorage.setItem(STORAGE_KEY, '{definitely-not-json');
    const first = mount({ storage: corruptStorage, animations: false });
    expect(first.container.querySelector('[data-stat="start-best"]').textContent).toBe('0');
    expect(first.container.querySelector('[data-stat="start-highest"]').textContent).toBe('1');
    expect(first.container.querySelector('[data-stat="start-rescued"]').textContent).toBe('0');
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(first.controller.getProgress()).toMatchObject({ bestScore: 0, highestLevel: 1, gamesWon: 0 });
    const state = callController(() => first.controller.start());
    expect(state.level).toBe(1);
    expect(first.container.querySelector('[data-overlay]')).toBeNull();
    first.cleanup();

    const malformedStorage = createMemoryStorage();
    malformedStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        bestScore: 'lots',
        highestLevel: -3,
        lastPlayedLevel: 2.8,
        gamesWon: 2.9,
        totalAliensRescued: -5,
        starsByLevel: { 1: 9, 2: 2, x: 3, 4: '3' },
        injected: 'ignored',
      }),
    );
    const second = mount({ storage: malformedStorage, animations: false });
    expect(second.container.querySelector('[data-stat="start-best"]').textContent).toBe('0');
    expect(second.container.querySelector('[data-stat="start-highest"]').textContent).toBe('1');
    expect(second.container.querySelector('[data-stat="start-rescued"]').textContent).toBe('0');
    expect(second.controller.getProgress()).toEqual({
      bestScore: 0,
      highestLevel: 1,
      lastPlayedLevel: 2,
      gamesWon: 2,
      totalAliensRescued: 0,
      starsByLevel: { 2: 2 },
    });
  });

  it('tolerates throwing storage during moves and wins without crashing', async () => {
    const user = userEvent.setup();
    const storage = createThrowingStorage();
    const { container, controller } = mount({
      gameState: createNearWinState(),
      animations: false,
      storage,
    });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }));
    expect(controller.getEngineState().status).toBe('won');
    expect(container.querySelector('[data-overlay="win"]')).not.toBeNull();
    expect(container.querySelector('[data-stat="win-score"]').textContent).toBe('105');
    expect(controller.getProgress()).toMatchObject({
      gamesWon: 1,
      highestLevel: 2,
      bestScore: 105,
      totalAliensRescued: 3,
    });
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('105');
    expect(screen.getByRole('status').textContent).toMatch(/All aliens are home!/);
  });

  it('uses globalThis.localStorage when no storage option is supplied', async () => {
    const user = userEvent.setup();
    window.localStorage.removeItem(STORAGE_KEY);
    try {
      const { controller } = mount({
        gameState: createNearWinState(),
        animations: false,
        storage: undefined,
      });
      await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }));
      const raw = window.localStorage.getItem(STORAGE_KEY);
      expect(raw).not.toBeNull();
      const stored = JSON.parse(raw);
      expect(stored.gamesWon).toBe(1);
      expect(stored.highestLevel).toBe(2);
      expect(stored.bestScore).toBe(105);
      expect(controller.getProgress().gamesWon).toBe(1);
    } finally {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  });

  it('destroy stops persistence updates when controller methods are called afterwards', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { controller } = mount({
      gameState: createNearWinState(),
      animations: false,
      storage,
    });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }));
    const before = readStoredProgress(storage);
    callController(() => controller.destroy());
    controller.nextLevel();
    controller.startLevel(4);
    controller.selectColor(1);
    expect(readStoredProgress(storage)).toEqual(before);
    expect(controller.getEngineState().level).toBe(1);
  });
});
