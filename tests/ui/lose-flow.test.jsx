import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { applyColor, createGameFromConfig } from '../../src/game/index.js';
import {
  callController,
  createMemoryStorage,
  createNearLossState,
  mount,
  readStoredProgress,
  writeStoredProgress,
} from './helpers.jsx';

describe('lose overlay and result recording', () => {
  it('running out of fuel opens the lose dialog with stats, focus and announcement', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { container, controller } = mount({
      gameState: createNearLossState(),
      animations: false,
      storage,
    });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 2 aliens' }));

    const game = controller.getEngineState();
    expect(game.status).toBe('lost');
    expect(game.movesLeft).toBe(0);
    expect(game.capturedCount).toBe(3);
    expect(game.score).toBe(50);

    const overlay = container.querySelector('[data-overlay="lose"]');
    expect(overlay).not.toBeNull();
    const dialog = screen.getByRole('dialog', { name: 'Out of fuel!' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'lose-title');
    expect(screen.getByRole('heading', { level: 2, name: 'Out of fuel!' })).toBeInTheDocument();
    expect(within(dialog).getByText(/Mission incomplete · Level 1/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Tiny Drift/)).toBeInTheDocument();
    expect(container.querySelector('[data-stat="lose-captured"]').textContent).toBe('3 of 4');
    expect(container.querySelector('[data-stat="lose-score"]').textContent).toBe('50');
    expect(container.querySelector('[data-stat="lose-best"]').textContent).toBe('50');

    const tryAgain = screen.getByRole('button', { name: 'Try Again' });
    expect(tryAgain).toHaveAttribute('data-action', 'try-again');
    expect(document.activeElement).toBe(tryAgain);
    expect(screen.getByRole('status').textContent).toBe(
      'Rescued 2 Blips for 50 points. Fuel 0 left. Score 50. The fuel is spent — 3 of 4 aliens made it aboard.',
    );
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('50');
    expect(container.querySelector('[data-action="lose-start-level-1"]')).toHaveTextContent('Start from Level 1');
    expect(container.querySelectorAll('[data-action="start-level-1"]')).toHaveLength(0);
    container.querySelectorAll('.species-button').forEach((button) => expect(button).toBeDisabled());
    container.querySelectorAll('.tool-button').forEach((button) => expect(button).toBeDisabled());
    expect(screen.getByRole('button', { name: 'How to play' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Levels' })).toBeDisabled();

    await user.keyboard('{Escape}');
    expect(container.querySelector('[data-overlay="lose"]')).not.toBeNull();
    await user.click(overlay);
    expect(container.querySelector('[data-overlay="lose"]')).not.toBeNull();
  });

  it('records the loss exactly once without incrementing win counters', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { controller } = mount({ gameState: createNearLossState(), animations: false, storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 2 aliens' }));
    const stored = readStoredProgress(storage);
    expect(stored).toMatchObject({
      bestScore: 50,
      highestLevel: 1,
      lastPlayedLevel: 1,
      gamesWon: 0,
      totalAliensRescued: 2,
    });
    expect(stored.starsByLevel).toEqual({});
    expect(controller.getProgress()).toEqual(stored);

    expect(callController(() => controller.selectColor(0))).toMatchObject({ moved: false });
    expect(callController(() => controller.undo())).toMatchObject({ undone: false });
    expect(callController(() => controller.showHint())).toBeNull();
    expect(callController(() => controller.openHelp())).toBe(false);
    await new Promise((resolve) => {
      setTimeout(resolve, 15);
    });
    const again = readStoredProgress(storage);
    expect(again.gamesWon).toBe(0);
    expect(again.totalAliensRescued).toBe(2);
    expect(controller.getUiState().overlay).toBe('lose');
  });

  it('Try Again restarts a fresh mission with full fuel and preserved progress', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { container, controller } = mount({
      gameState: createNearLossState(),
      animations: false,
      storage,
    });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 2 aliens' }));
    await user.click(screen.getByRole('button', { name: 'Try Again' }));

    const fresh = controller.getEngineState();
    expect(fresh.level).toBe(1);
    expect(fresh.levelName).toBe('First Contact');
    expect(fresh.status).toBe('playing');
    expect(fresh.score).toBe(0);
    expect(fresh.history).toHaveLength(0);
    expect(fresh.movesLeft).toBe(fresh.moves);
    expect(fresh.movesLeft).toBe(6);
    expect(fresh.capturedCount).toBe(3);
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(controller.getUiState().overlay).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(/^Mission 1: First Contact\./);
    expect(document.activeElement.classList.contains('species-button')).toBe(true);
    expect(document.activeElement.disabled).toBe(false);
    const stored = readStoredProgress(storage);
    expect(stored).toMatchObject({
      bestScore: 50,
      highestLevel: 1,
      lastPlayedLevel: 1,
      gamesWon: 0,
      totalAliensRescued: 2,
    });
  });

  it('Start from Level 1 in the lose dialog starts the first campaign mission', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { container, controller } = mount({
      gameState: createNearLossState(),
      animations: false,
      storage,
    });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 2 aliens' }));
    await user.click(screen.getByRole('button', { name: 'Start from Level 1' }));

    const fresh = controller.getEngineState();
    expect(fresh.level).toBe(1);
    expect(fresh.levelName).toBe('First Contact');
    expect(fresh.status).toBe('playing');
    expect(fresh.movesLeft).toBe(6);
    expect(fresh.score).toBe(0);
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(controller.getUiState().overlay).toBeNull();
    expect(document.activeElement.classList.contains('species-button')).toBe(true);
    expect(readStoredProgress(storage).gamesWon).toBe(0);
    expect(readStoredProgress(storage).totalAliensRescued).toBe(2);
  });

  it('an already-lost initial gameState opens the lose overlay and records on startup', () => {
    const storage = createMemoryStorage();
    const lostState = applyColor(createNearLossState(), 1);
    expect(lostState.status).toBe('lost');
    const { container, controller } = mount({ gameState: lostState, animations: false, storage });
    expect(container.querySelector('[data-overlay="lose"]')).not.toBeNull();
    expect(screen.getByRole('dialog', { name: 'Out of fuel!' })).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try Again' }));
    expect(controller.getUiState().overlay).toBe('lose');
    expect(container.querySelector('[data-stat="lose-captured"]').textContent).toBe('3 of 4');
    const stored = readStoredProgress(storage);
    expect(stored).toMatchObject({
      bestScore: 50,
      highestLevel: 1,
      lastPlayedLevel: 1,
      gamesWon: 0,
      totalAliensRescued: 2,
    });
    expect(controller.getProgress()).toEqual(stored);
    callController(() => controller.showHint());
    expect(readStoredProgress(storage).totalAliensRescued).toBe(2);
  });

  it('a loss never lowers best score, unlocked levels, stars or win counts', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, {
      bestScore: 500,
      highestLevel: 4,
      lastPlayedLevel: 3,
      gamesWon: 2,
      totalAliensRescued: 10,
      starsByLevel: { 1: 3, 3: 2 },
    });
    const state = createGameFromConfig(
      { board: ['01', '10'], moves: 1, speciesCount: 2, name: 'Cryo Drift', tagline: 'Deep freeze' },
      { level: 4 },
    );
    const { container, controller } = mount({ gameState: state, animations: false, storage });
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('500');
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 2 aliens' }));
    const stored = readStoredProgress(storage);
    expect(stored).toMatchObject({
      bestScore: 500,
      highestLevel: 4,
      lastPlayedLevel: 4,
      gamesWon: 2,
      totalAliensRescued: 12,
    });
    expect(stored.starsByLevel).toEqual({ 1: 3, 3: 2 });
    expect(controller.getProgress()).toEqual(stored);
    expect(container.querySelector('[data-stat="lose-best"]').textContent).toBe('500');
    expect(container.querySelector('[data-stat="lose-score"]').textContent).toBe('50');
    expect(screen.getByRole('dialog', { name: 'Out of fuel!' })).toHaveTextContent(/Level 4/);
  });
});
