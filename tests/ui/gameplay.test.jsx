import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createGameFromConfig } from '../../src/game/index.js';
import {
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
