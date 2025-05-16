import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createGameFromConfig } from '../../src/game/index.js';
import {
  callController,
  mount,
  mountPlaying,
} from './helpers.jsx';

describe('hints', () => {
  it('toolbar Hint computes a feasible hint, highlights the species and leaves fuel untouched', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    const before = controller.getEngineState();
    const hintButton = screen.getByRole('button', { name: 'Hint' });
    expect(hintButton).toHaveAttribute('data-action', 'hint');
    expect(hintButton).toHaveAttribute('aria-keyshortcuts', 'H');
    await user.click(hintButton);

    const hint = controller.getUiState().hint;
    expect(hint).toMatchObject({ color: 2, solution: [2, 1, 0], moves: 3, feasible: true, optimal: true });
    expect(controller.getEngineState()).toBe(before);
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getEngineState().score).toBe(0);

    const zap = container.querySelector('.species-button[data-species="2"]');
    expect(zap).toHaveAttribute('data-hint', 'true');
    expect(zap).toHaveClass('is-hint');
    expect(zap).toHaveTextContent('Hint');
    expect(container.querySelector('.species-button[data-species="1"]')).not.toHaveAttribute('data-hint');
    expect(container.querySelectorAll('[data-hint="true"]')).toHaveLength(1);
    expect(hintButton).toHaveClass('is-active');
    expect(screen.getByRole('status').textContent).toBe(
      'Hint: charge the beam to Zap to rescue 9 aliens.',
    );
  });

  it('controller.showHint returns the hint object and announces the target species', () => {
    const { container, controller } = mountPlaying();
    let hint;
    hint = callController(() => controller.showHint());
    expect(hint).toMatchObject({ color: 2, feasible: true, optimal: true });
    expect(controller.getUiState().hint).toEqual(hint);
    expect(container.querySelector('.species-button[data-species="2"]')).toHaveAttribute('data-hint', 'true');
    expect(screen.getByRole('status').textContent).toBe(
      'Hint: charge the beam to Zap to rescue 9 aliens.',
    );
  });

  it('clicking the hinted species makes the move and clears the hint', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    await user.click(screen.getByRole('button', { name: 'Hint' }));
    expect(controller.getUiState().hint).not.toBeNull();
    await user.click(container.querySelector('.species-button[data-species="2"]'));
    expect(controller.getUiState().hint).toBeNull();
    expect(container.querySelectorAll('[data-hint]')).toHaveLength(0);
    expect(controller.getEngineState().capturedCount).toBe(12);
    expect(controller.getEngineState().movesLeft).toBe(5);
    expect(screen.getByRole('status').textContent).toBe(
      'Rescued 9 Zaps for 260 points. Fuel 5 left. Score 260.',
    );
  });

  it('clears the active hint on undo and on restart', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
    await user.click(screen.getByRole('button', { name: 'Hint' }));
    expect(controller.getUiState().hint).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getUiState().hint).toBeNull();
    expect(container.querySelectorAll('[data-hint]')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Hint' }));
    expect(controller.getUiState().hint).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Restart' }));
    expect(controller.getUiState().hint).toBeNull();
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(screen.getByRole('status').textContent).toMatch(/^Mission 1: First Contact\./);
  });

  it('announces an infeasible hint when fuel cannot cover the route', () => {
    const state = createGameFromConfig(
      { board: ['01', '10'], moves: 1, speciesCount: 2, name: 'Tiny Drift', tagline: 'Short on fuel' },
      { level: 1 },
    );
    const { container, controller } = mount({ gameState: state, animations: false });
    const hint = callController(() => controller.showHint());
    expect(hint).toMatchObject({ color: 1, solution: [1, 0], moves: 2, feasible: false, optimal: false });
    expect(container.querySelector('.species-button[data-species="1"]')).toHaveAttribute('data-hint', 'true');
    expect(container.querySelector('.species-button[data-species="1"]')).toHaveTextContent('+2');
    expect(screen.getByRole('status').textContent).toBe(
      'No guaranteed win with 1 fuel left. Try Blip to rescue 2 aliens.',
    );
    expect(controller.getEngineState().status).toBe('playing');
    expect(controller.getEngineState().movesLeft).toBe(1);
  });

  it('recomputes the hint when clicked repeatedly without changing the position', async () => {
    const user = userEvent.setup();
    const { controller } = mountPlaying();
    await user.click(screen.getByRole('button', { name: 'Hint' }));
    const first = controller.getUiState().hint;
    await user.click(screen.getByRole('button', { name: 'Hint' }));
    const second = controller.getUiState().hint;
    expect(second).not.toBe(first);
    expect(second).toEqual(first);
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(screen.getByRole('status').textContent).toBe(
      'Hint: charge the beam to Zap to rescue 9 aliens.',
    );
  });

  it('returns null without a hint when called before starting or under an overlay', () => {
    const startScreen = mount();
    expect(callController(() => startScreen.controller.showHint())).toBeNull();
    expect(startScreen.controller.getUiState().hint).toBeNull();
    expect(startScreen.container.querySelectorAll('[data-hint]')).toHaveLength(0);

    const playing = mountPlaying();
    callController(() => playing.controller.openHelp());
    const before = playing.controller.getEngineState();
    expect(callController(() => playing.controller.showHint())).toBeNull();
    expect(playing.controller.getUiState().hint).toBeNull();
    expect(playing.controller.getEngineState()).toBe(before);
    expect(playing.controller.getUiState().overlay).toBe('help');
    expect(playing.container.querySelectorAll('[data-hint]')).toHaveLength(0);
  });
});
