import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { applyColor } from '../../src/game/index.js';
import {
  callController,
  createMemoryStorage,
  createNearWinState,
  mount,
  readStoredProgress,
} from './helpers.jsx';

describe('win overlay and result recording', () => {
  it('a winning move opens the win dialog with stars, stats, focus and announcement', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { container } = mount({ gameState: createNearWinState(), animations: false, storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }));

    const overlay = container.querySelector('[data-overlay="win"]');
    expect(overlay).not.toBeNull();
    const dialog = screen.getByRole('dialog', { name: 'All aliens home!' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'win-title');
    expect(screen.getByRole('heading', { level: 2, name: 'All aliens home!' })).toBeInTheDocument();
    expect(within(dialog).getByText(/Mission complete · Level 1/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Test Field/)).toBeInTheDocument();

    const rating = within(dialog).getByRole('img', { name: '3 out of 3 stars' });
    expect(rating.querySelectorAll('.star')).toHaveLength(3);
    expect(rating.querySelectorAll('.star[data-filled="true"]')).toHaveLength(3);
    expect(container.querySelector('[data-stat="win-score"]').textContent).toBe('105');
    expect(container.querySelector('[data-stat="win-bonus"]').textContent).toBe('25');
    expect(container.querySelector('[data-stat="win-best"]').textContent).toBe('105');
    expect(container.querySelector('[data-stat="win-captured"]').textContent).toBe('4/4');

    const nextButton = screen.getByRole('button', { name: 'Next Level' });
    const replayButton = screen.getByRole('button', { name: 'Replay Level' });
    expect(nextButton).toHaveAttribute('data-action', 'next-level');
    expect(replayButton).toHaveAttribute('data-action', 'replay-level');
    expect(document.activeElement).toBe(nextButton);
    expect(screen.getByRole('status').textContent).toBe(
      'Rescued 3 Blips for 80 points. Fuel 1 left. Score 105. All aliens are home!',
    );
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('105');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4');

    container.querySelectorAll('.species-button').forEach((button) => expect(button).toBeDisabled());
    container.querySelectorAll('.tool-button').forEach((button) => expect(button).toBeDisabled());
    expect(screen.getByRole('button', { name: 'How to play' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Levels' })).toBeDisabled();

    await user.keyboard('{Escape}');
    expect(container.querySelector('[data-overlay="win"]')).not.toBeNull();
    await user.click(overlay);
    expect(container.querySelector('[data-overlay="win"]')).not.toBeNull();
  });

  it('records the win exactly once and mirrors progress in the store', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { controller } = mount({ gameState: createNearWinState(), animations: false, storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }));

    const stored = readStoredProgress(storage);
    expect(stored).toMatchObject({
      bestScore: 105,
      highestLevel: 2,
      lastPlayedLevel: 2,
      gamesWon: 1,
      totalAliensRescued: 3,
    });
    expect(stored.starsByLevel).toEqual({ 1: 3 });
    expect(controller.getProgress()).toEqual(stored);

    expect(callController(() => controller.openHelp())).toBe(false);
    expect(callController(() => controller.openLevels())).toBe(false);
    expect(callController(() => controller.showHint())).toBeNull();
    expect(callController(() => controller.selectColor(1))).toMatchObject({ moved: false });
    expect(callController(() => controller.undo())).toMatchObject({ undone: false });
    await new Promise((resolve) => {
      setTimeout(resolve, 15);
    });

    const again = readStoredProgress(storage);
    expect(again.gamesWon).toBe(1);
    expect(again.totalAliensRescued).toBe(3);
    expect(again.starsByLevel).toEqual({ 1: 3 });
    expect(controller.getUiState().overlay).toBe('win');
  });

  it('initial already-won gameState opens the win overlay and records once on startup', () => {
    const storage = createMemoryStorage();
    const wonState = applyColor(createNearWinState(), 1);
    expect(wonState.status).toBe('won');
    const { controller, container } = mount({ gameState: wonState, animations: false, storage });
    expect(container.querySelector('[data-overlay="win"]')).not.toBeNull();
    expect(screen.getByRole('dialog', { name: 'All aliens home!' })).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next Level' }));
    expect(controller.getUiState().overlay).toBe('win');
    expect(controller.getUiState().started).toBe(true);
    const stored = readStoredProgress(storage);
    expect(stored).toMatchObject({
      bestScore: 105,
      highestLevel: 2,
      lastPlayedLevel: 2,
      gamesWon: 1,
      totalAliensRescued: 3,
    });
    expect(stored.starsByLevel).toEqual({ 1: 3 });
    expect(controller.getProgress()).toEqual(stored);
    expect(container.querySelector('[data-stat="win-best"]').textContent).toBe('105');
    callController(() => controller.showHint());
    expect(readStoredProgress(storage).gamesWon).toBe(1);
  });

  it('renders a two-star rating for a win with moderate remaining fuel', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const state = { ...createNearWinState(), moves: 6, movesLeft: 3 };
    const { container } = mount({ gameState: state, animations: false, storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }));
    const rating = screen.getByRole('img', { name: '2 out of 3 stars' });
    const stars = Array.from(rating.querySelectorAll('.star'));
    expect(stars.map((star) => star.getAttribute('data-filled'))).toEqual(['true', 'true', 'false']);
    expect(container.querySelector('[data-stat="win-score"]').textContent).toBe('130');
    expect(container.querySelector('[data-stat="win-bonus"]').textContent).toBe('50');
    expect(container.querySelector('[data-stat="win-captured"]').textContent).toBe('4/4');
    expect(readStoredProgress(storage).starsByLevel).toEqual({ 1: 2 });
    expect(readStoredProgress(storage).gamesWon).toBe(1);
  });

  it('renders a one-star rating when the mission finishes on its last fuel', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const state = { ...createNearWinState(), moves: 12, movesLeft: 2 };
    const { container } = mount({ gameState: state, animations: false, storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }));
    const rating = screen.getByRole('img', { name: '1 out of 3 stars' });
    expect(rating.querySelectorAll('.star[data-filled="true"]')).toHaveLength(1);
    expect(rating.querySelectorAll('.star[data-filled="false"]')).toHaveLength(2);
    expect(container.querySelector('[data-stat="win-score"]').textContent).toBe('105');
    expect(container.querySelector('[data-stat="win-bonus"]').textContent).toBe('25');
    expect(readStoredProgress(storage).starsByLevel).toEqual({ 1: 1 });
  });
});
