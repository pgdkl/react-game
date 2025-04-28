import { describe, expect, it } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { startGame } from '../../src/app.jsx';
import { createGame } from '../../src/game/index.js';
import {
  callController,
  createMemoryStorage,
  mount,
  writeStoredProgress,
} from './helpers.jsx';

describe('startGame bootstrap and validation', () => {
  it('throws a clear TypeError for an unusable root element', () => {
    expect(() => startGame(null)).toThrow(TypeError);
    expect(() => startGame({})).toThrow(/root/i);
  });

  it('rejects gameState objects missing board or captured arrays', () => {
    expect(() => startGame(document.createElement('div'), { gameState: {} })).toThrow(/gameState/i);
    expect(() => startGame(document.createElement('div'), { gameState: { board: [] } })).toThrow(TypeError);
    expect(() => startGame(document.createElement('div'), { gameState: { board: [[0]], captured: [] } })).toThrow(/captured/i);
    expect(() => startGame(document.createElement('div'), { gameState: { board: [[0]], captured: [[true]] } })).toThrow(/engine state/i);
  });

  it('exposes the controller on root.__aliensGoHome and replaces prior content', () => {
    const container = document.createElement('div');
    container.innerHTML = '<p>stale scaffold</p>';
    document.body.appendChild(container);
    const storage = createMemoryStorage();
    let controller;
    act(() => {
      controller = startGame(container, { storage, animations: false });
    });
    expect(container.__aliensGoHome).toBe(controller);
    expect(container.textContent).not.toContain('stale scaffold');
    expect(typeof controller.getEngineState).toBe('function');
    expect(typeof controller.destroy).toBe('function');
    expect(controller.store.getState().game.level).toBe(1);
    act(() => controller.destroy());
    container.remove();
  });
});

describe('start overlay', () => {
  it('shows the hero dialog with how-to steps and focus on Play', () => {
    const { container, controller } = mount();
    const overlay = container.querySelector('[data-overlay="start"]');
    expect(overlay).not.toBeNull();
    const dialog = screen.getByRole('dialog', { name: 'Aliens Go Home' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('heading', { level: 1, name: 'Aliens Go Home' })).toBeInTheDocument();
    expect(within(dialog).getByText('Charge the homing beam')).toBeInTheDocument();
    expect(within(dialog).getByText('Chain swarm streaks')).toBeInTheDocument();
    expect(within(dialog).getByText('Make it home before empty')).toBeInTheDocument();
    const play = screen.getByRole('button', { name: 'Play' });
    expect(play).toHaveAttribute('data-action', 'play');
    expect(document.activeElement).toBe(play);
    expect(container.querySelector('[data-action="start-level-1"]')).toBeNull();
    expect(controller.getUiState().started).toBe(false);
    expect(controller.getUiState().overlay).toBe('start');
  });

  it('shows saved progress stats and a Continue label with Start from Level 1 when unlocked', () => {
    const storage = createMemoryStorage();
    writeStoredProgress(storage, {
      bestScore: 420,
      highestLevel: 3,
      lastPlayedLevel: 3,
      gamesWon: 2,
      totalAliensRescued: 17,
      starsByLevel: { 1: 3, 2: 2 },
    });
    const { container, controller } = mount({ storage });
    expect(container.querySelector('[data-stat="start-best"]').textContent).toBe('420');
    expect(container.querySelector('[data-stat="start-highest"]').textContent).toBe('3');
    expect(container.querySelector('[data-stat="start-rescued"]').textContent).toBe('17');
    expect(screen.getByRole('button', { name: 'Continue Level 3' })).toHaveAttribute('data-action', 'play');
    expect(screen.getByRole('button', { name: 'Start from Level 1' })).toHaveAttribute('data-action', 'start-level-1');
    expect(controller.getEngineState().level).toBe(3);
    expect(controller.getEngineState().levelName).toBe('Asteroid Alley');
  });

  it('pre-creates the mission from options.level when provided', () => {
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 4 });
    const { controller } = mount({ storage, level: 2 });
    expect(controller.getEngineState().level).toBe(2);
    expect(controller.getEngineState().levelName).toBe('Moonbeam');
  });

  it('does not dismiss on Escape or backdrop click', async () => {
    const user = userEvent.setup();
    const { container } = mount();
    await user.keyboard('{Escape}');
    expect(container.querySelector('[data-overlay="start"]')).not.toBeNull();
    const overlay = container.querySelector('[data-overlay="start"]');
    await user.click(overlay);
    expect(container.querySelector('[data-overlay="start"]')).not.toBeNull();
  });

  it('Play enters the game keeping the pre-created board and focuses the palette', async () => {
    const user = userEvent.setup();
    const { container, controller } = mount();
    const before = controller.getEngineState();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(container.querySelector('[data-overlay]')).toBeNull();
    const after = controller.getEngineState();
    expect(after.board).toBe(before.board);
    expect(after.level).toBe(1);
    expect(controller.getUiState().started).toBe(true);
    expect(controller.getUiState().overlay).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(/Mission 1: First Contact/);
    const active = document.activeElement;
    expect(active.classList.contains('species-button')).toBe(true);
    expect(active.disabled).toBe(false);
  });

  it('Start from Level 1 starts a fresh first mission from the stored-progress screen', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 4, bestScore: 100 });
    const { container, controller } = mount({ storage });
    expect(controller.getEngineState().level).toBe(4);
    await user.click(screen.getByRole('button', { name: 'Start from Level 1' }));
    expect(controller.getEngineState().level).toBe(1);
    expect(controller.getEngineState().levelName).toBe('First Contact');
    expect(controller.getUiState().overlay).toBeNull();
    expect(container.querySelector('[data-overlay]')).toBeNull();
  });

  it('forwards the seed option to procedural level creation', () => {
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 13 });
    const { controller } = mount({ storage, level: 13, seed: 'orion' });
    const expected = createGame({ level: 13, seed: 'orion' });
    expect(controller.getEngineState().procedural).toBe(true);
    expect(controller.getEngineState().board).toEqual(expected.board);
    expect(controller.getEngineState().seed).toBe(expected.seed);
  });

  it('renders header, HUD, palette, tools, live status and footer landmarks', () => {
    const { container } = mount();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent(/Original 2019 prototype by Prasanga Dhakal/);
    expect(screen.getByRole('contentinfo')).toHaveTextContent(/U/);
    expect(container.querySelector('.hud')).toHaveAttribute('aria-label', 'Mission status');
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('status')).toHaveAttribute('aria-atomic', 'true');
    expect(container.querySelector('.status-line')).toBeVisible();
    expect(screen.getByRole('button', { name: 'How to play' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Levels' })).toBeDisabled();
  });
});

describe('controller lifecycle', () => {
  it('controller.start() enters play, clears hints and announces the mission', () => {
    const { controller, container } = mount();
    let state;
    act(() => {
      state = controller.start();
    });
    expect(state.level).toBe(1);
    expect(controller.getUiState().overlay).toBeNull();
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(/^Mission 1: First Contact\./);
  });

  it('destroy unmounts, clears root, removes controller and keyboard listener', () => {
    const { container, controller } = mount();
    act(() => controller.destroy());
    expect(container.__aliensGoHome).toBeUndefined();
    expect(container.innerHTML).toBe('');
    expect(screen.queryByRole('main')).toBeNull();
    // Destroy is idempotent.
    expect(() => act(() => controller.destroy())).not.toThrow();
    // Controller calls after destroy are inert no-ops.
    expect(controller.selectColor(1).moved).toBe(false);
    expect(controller.showHint()).toBeNull();
    expect(controller.openHelp()).toBe(false);
    expect(controller.closeOverlay()).toBe(false);
  });

  it('keeps update helpers callable via callController', () => {
    const { controller } = mount();
    const result = callController(() => controller.startLevel(2));
    expect(result.level).toBe(2);
    expect(controller.getProgress().highestLevel).toBe(1);
    const opened = callController(() => controller.openHelp());
    expect(opened).toBe(true);
    expect(screen.getByRole('dialog', { name: 'How to play' })).toBeInTheDocument();
  });
});
