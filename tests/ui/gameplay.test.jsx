import { describe, expect, it } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createGameFromConfig } from '../../src/game/index.js';
import {
  callController,
  createMemoryStorage,
  mount,
  mountPlaying,
  readStoredProgress,
  writeStoredProgress,
} from './helpers.jsx';

function createStreakBoard() {
  return createGameFromConfig(
    { board: ['011', '202', '221'], moves: 4, speciesCount: 3, name: 'Streak Lab' },
    { level: 1 },
  );
}

describe('gameplay via the species palette', () => {
  it('clicking an enabled species rescues aliens and updates HUD, board and live region', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));

    const game = controller.getEngineState();
    expect(game.capturedCount).toBe(7);
    expect(game.movesLeft).toBe(5);
    expect(game.score).toBe(110);
    expect(game.streak).toBe(1);
    expect(game.beamColor).toBe(1);

    expect(container.querySelector('[data-hud="captured"]').textContent).toBe('7');
    expect(container.querySelector('[data-hud="moves"]').textContent).toBe('5');
    expect(container.querySelector('[data-hud="score"]').textContent).toBe('110');
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('110');
    expect(container.querySelector('[data-hud="streak"]').textContent).toBe('×2');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '7');
    expect(container.querySelector('[data-hud="progress-fill"]')).toHaveStyle({ width: '28%' });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Rescued 4 Blips for 110 points. Fuel 5 left. Score 110.',
    );
    expect(container.querySelectorAll('.cell[data-captured="true"]')).toHaveLength(7);
    expect(container.querySelector('.board')).toHaveAttribute(
      'aria-label',
      'Level 1 field, 5 by 5. 7 of 25 aliens aboard. Beam colour Blip.',
    );

    expect(container.querySelector('[data-preview="0"]').textContent).toBe('+3');
    expect(container.querySelector('[data-preview="1"]').textContent).toBe('+0');
    expect(container.querySelector('[data-preview="2"]').textContent).toBe('+9');
    const zog = container.querySelector('.species-button[data-species="0"]');
    const blip = container.querySelector('.species-button[data-species="1"]');
    expect(zog).toBeEnabled();
    expect(blip).toBeDisabled();
    expect(blip).toHaveClass('is-beam');
    expect(container.querySelector('.species-button[data-species="2"]')).toBeEnabled();
  });

  it('chains consecutive swarms into higher multipliers with accurate announcements', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
    await user.click(screen.getByRole('button', { name: 'Beam Zap, Sun: would rescue 9 aliens' }));

    const game = controller.getEngineState();
    expect(game.capturedCount).toBe(16);
    expect(game.movesLeft).toBe(4);
    expect(game.score).toBe(500);
    expect(game.streak).toBe(2);

    expect(container.querySelector('[data-hud="score"]').textContent).toBe('500');
    expect(container.querySelector('[data-hud="streak"]').textContent).toBe('×3');
    expect(container.querySelector('.hud-card--streak')).toHaveAttribute('data-active', 'true');
    expect(container.querySelector('[data-hud="progress-fill"]')).toHaveStyle({ width: '64%' });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Rescued 9 Zaps for 390 points. Fuel 4 left. Score 500.',
    );
    expect(container.querySelectorAll('.cell[data-captured="true"]')).toHaveLength(16);
  });

  it('resets the swarm streak after a single-alien rescue', async () => {
    const user = userEvent.setup();
    const { container, controller } = mount({
      gameState: createStreakBoard(),
      animations: false,
    });
    expect(container.querySelector('[data-preview="1"]').textContent).toBe('+2');
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 2 aliens' }));
    expect(controller.getEngineState().streak).toBe(1);
    expect(container.querySelector('[data-hud="streak"]').textContent).toBe('×2');
    expect(container.querySelector('.hud-card--streak')).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('status')).toHaveTextContent(/Rescued 2 Blips for 50 points/);

    expect(container.querySelector('[data-preview="0"]').textContent).toBe('+1');
    await user.click(screen.getByRole('button', { name: 'Beam Zog, Lime: would rescue 1 alien' }));
    const game = controller.getEngineState();
    expect(game.streak).toBe(0);
    expect(game.score).toBe(60);
    expect(container.querySelector('[data-hud="streak"]').textContent).toBe('×1');
    expect(container.querySelector('.hud-card--streak')).not.toHaveAttribute('data-active');
    expect(screen.getByRole('status').textContent).toBe(
      'Rescued 1 Zog for 10 points. Fuel 2 left. Score 60.',
    );
  });

  it('persists live best score to storage and progress as the score grows', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    const { container } = mountPlaying({ storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
    expect(readStoredProgress(storage).bestScore).toBe(110);
    expect(readStoredProgress(storage).gamesWon).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Beam Zap, Sun: would rescue 9 aliens' }));
    expect(readStoredProgress(storage).bestScore).toBe(500);
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('500');
  });

  it('never lowers a stored best score when the new score is smaller', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { bestScore: 1000 });
    const { container } = mountPlaying({ storage });
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
    expect(readStoredProgress(storage).bestScore).toBe(1000);
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('1000');
    expect(container.querySelector('[data-hud="score"]').textContent).toBe('110');
  });
});

describe('locked controls and rejected moves', () => {
  it('ignores clicks on disabled species buttons without flashing or moving', () => {
    const { container, controller } = mountPlaying();
    const zog = container.querySelector('.species-button[data-species="0"]');
    expect(zog).toBeDisabled();
    fireEvent.click(zog);
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getUiState().flash).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(/Pick a species to charge the homing beam/);
  });

  it('returns moved true from controller.selectColor for a valid charge', () => {
    const { controller } = mountPlaying();
    const result = callController(() => controller.selectColor(1));
    expect(result).toEqual({ moved: true });
    expect(controller.getEngineState().capturedCount).toBe(7);
  });

  it('rejects the current beam colour with a helpful announcement and no fuel spent', () => {
    const { controller } = mountPlaying();
    const before = controller.getEngineState();
    const result = callController(() => controller.selectColor(0));
    expect(result).toEqual({ moved: false, reason: 'same-color' });
    const ui = controller.getUiState();
    expect(ui.flash).toMatchObject({ kind: 'invalid', reason: 'same-color', species: 0 });
    expect(typeof ui.flash.nonce).toBe('number');
    expect(ui.announcement).toBe('The beam is already Zog.');
    expect(controller.getEngineState()).toBe(before);
    expect(screen.getByRole('status')).toHaveTextContent('The beam is already Zog.');
  });

  it('rejects species that cannot reach the homing field with a no-capture message', () => {
    const state = createGameFromConfig(
      {
        board: ['011', '121', '111'],
        moves: 4,
        speciesCount: 3,
        name: 'Locked Core',
        tagline: 'Trap test',
      },
      { level: 1 },
    );
    const { container, controller } = mount({ gameState: state, animations: false });
    expect(container.querySelector('[data-preview="2"]').textContent).toBe('+0');
    expect(container.querySelector('.species-button[data-species="2"]')).toBeDisabled();
    const before = controller.getEngineState();
    const result = callController(() => controller.selectColor(2));
    expect(result).toEqual({ moved: false, reason: 'no-capture' });
    expect(controller.getUiState().flash).toMatchObject({
      kind: 'invalid',
      reason: 'no-capture',
      species: 2,
    });
    expect(controller.getUiState().announcement).toBe("Zap can't reach the homing field yet.");
    expect(controller.getEngineState()).toBe(before);
    expect(controller.getEngineState().movesLeft).toBe(4);
  });

  it('rejects invalid colour ids with incrementing flash nonces', () => {
    const { controller } = mountPlaying();
    const before = controller.getEngineState();
    expect(callController(() => controller.selectColor(9))).toEqual({
      moved: false,
      reason: 'invalid-color',
    });
    const firstFlash = controller.getUiState().flash;
    expect(firstFlash).toMatchObject({ kind: 'invalid', reason: 'invalid-color', species: null });
    expect(controller.getUiState().announcement).toBe("That beam can't be charged right now.");
    expect(callController(() => controller.selectColor(1.5))).toEqual({
      moved: false,
      reason: 'invalid-color',
    });
    const secondFlash = controller.getUiState().flash;
    expect(secondFlash.nonce).toBeGreaterThan(firstFlash.nonce);
    expect(controller.getEngineState()).toBe(before);
  });

  it('locks palette, tools and controller moves while a dialog overlay is open', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    await user.click(screen.getByRole('button', { name: 'How to play' }));
    expect(container.querySelector('[data-overlay="help"]')).not.toBeNull();
    container.querySelectorAll('.species-button').forEach((button) => {
      expect(button).toBeDisabled();
    });
    container.querySelectorAll('.tool-button').forEach((button) => {
      expect(button).toBeDisabled();
    });
    expect(screen.getByRole('button', { name: 'How to play' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Levels' })).toBeDisabled();

    const before = controller.getEngineState();
    expect(callController(() => controller.selectColor(1))).toEqual({ moved: false, reason: 'locked' });
    expect(controller.getUiState().announcement).toBe('Moves are locked right now.');
    expect(controller.getUiState().flash).toMatchObject({ kind: 'invalid', reason: 'locked' });
    expect(callController(() => controller.undo())).toEqual({ undone: false, reason: 'locked' });
    expect(callController(() => controller.showHint())).toBeNull();
    expect(callController(() => controller.openLevels())).toBe(false);
    expect(controller.getEngineState()).toBe(before);

    await user.click(screen.getByRole('button', { name: 'Got it' }));
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(controller.getEngineState().movesLeft).toBe(6);
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
    expect(controller.getEngineState().capturedCount).toBe(7);
    expect(controller.getEngineState().movesLeft).toBe(5);
    expect(container.querySelector('.tool-button[data-action="undo"]')).toBeEnabled();
    expect(container.querySelector('.tool-button[data-action="restart"]')).toBeEnabled();
  });

  it('locks every controller action before the mission starts', () => {
    const { container, controller } = mount();
    const before = controller.getEngineState();
    expect(callController(() => controller.selectColor(1))).toEqual({ moved: false, reason: 'locked' });
    expect(controller.getUiState().announcement).toBe('Moves are locked right now.');
    expect(controller.getUiState().flash).toMatchObject({ kind: 'invalid', reason: 'locked' });
    expect(callController(() => controller.undo())).toEqual({ undone: false, reason: 'locked' });
    expect(callController(() => controller.showHint())).toBeNull();
    expect(callController(() => controller.openHelp())).toBe(false);
    expect(callController(() => controller.openLevels())).toBe(false);
    expect(callController(() => controller.closeOverlay())).toBe(false);
    expect(controller.getEngineState()).toBe(before);
    expect(container.querySelector('[data-overlay="start"]')).not.toBeNull();
  });
});
