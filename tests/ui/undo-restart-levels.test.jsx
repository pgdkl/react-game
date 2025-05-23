import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SPECIES, createGame } from '../../src/game/index.js';
import {
  callController,
  createMemoryStorage,
  createNearWinState,
  mount,
  mountPlaying,
  writeStoredProgress,
} from './helpers.jsx';

describe('undo', () => {
  it('is disabled initially, then restores fuel, score, captured cells and beam', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    const undo = container.querySelector('[data-action="undo"]');
    expect(undo).toBeDisabled();
    expect(undo).toHaveAttribute('aria-keyshortcuts', 'U');

    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
    expect(undo).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Beam Zap, Sun: would rescue 9 aliens' }));
    expect(controller.getEngineState().score).toBe(500);

    await user.click(undo);
    let game = controller.getEngineState();
    expect(game.capturedCount).toBe(7);
    expect(game.movesLeft).toBe(5);
    expect(game.score).toBe(110);
    expect(game.streak).toBe(1);
    expect(game.beamColor).toBe(1);
    expect(game.stats.undos).toBe(1);
    expect(container.querySelector('[data-hud="moves"]').textContent).toBe('5');
    expect(container.querySelector('[data-hud="score"]').textContent).toBe('110');
    expect(container.querySelector('[data-hud="captured"]').textContent).toBe('7');
    expect(container.querySelector('[data-hud="streak"]').textContent).toBe('×2');
    expect(container.querySelectorAll('.cell[data-captured="true"]')).toHaveLength(7);
    expect(screen.getByRole('status').textContent).toBe('Undid the last move. Fuel 5 left. Score 110.');
    expect(undo).toBeEnabled();

    await user.click(undo);
    game = controller.getEngineState();
    expect(game.capturedCount).toBe(3);
    expect(game.movesLeft).toBe(6);
    expect(game.score).toBe(0);
    expect(game.streak).toBe(0);
    expect(game.beamColor).toBe(0);
    expect(game.history).toHaveLength(0);
    expect(game.stats.undos).toBe(2);
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('500');
    expect(screen.getByRole('status').textContent).toBe('Undid the last move. Fuel 6 left. Score 0.');
    expect(undo).toBeDisabled();
  });

  it('rejects undo when there is no history and announces why', () => {
    const { controller } = mountPlaying();
    const before = controller.getEngineState();
    const result = callController(() => controller.undo());
    expect(result).toEqual({ undone: false, reason: 'no-history' });
    expect(controller.getEngineState()).toBe(before);
    expect(controller.getUiState().announcement).toBe('Nothing to undo yet.');
    expect(controller.getUiState().flash).toMatchObject({ kind: 'invalid', reason: 'no-history' });
  });
});

describe('restart and level navigation', () => {
  it('toolbar Restart resets the current mission and focuses the palette', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    const initial = controller.getEngineState();
    await user.click(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
    await user.click(screen.getByRole('button', { name: 'Hint' }));
    expect(controller.getUiState().hint).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Restart' }));

    const fresh = controller.getEngineState();
    expect(fresh).not.toBe(initial);
    expect(fresh.level).toBe(1);
    expect(fresh.levelName).toBe('First Contact');
    expect(fresh.board).toEqual(initial.board);
    expect(fresh.capturedCount).toBe(3);
    expect(fresh.movesLeft).toBe(6);
    expect(fresh.score).toBe(0);
    expect(fresh.streak).toBe(0);
    expect(fresh.history).toHaveLength(0);
    expect(fresh.stats).toEqual({ moves: 0, aliens: 0, undos: 0, maxCapture: 0, maxStreak: 0 });
    expect(controller.getUiState().hint).toBeNull();
    expect(controller.getUiState().flash).toBeNull();
    expect(container.querySelector('.tool-button[data-action="undo"]')).toBeDisabled();
    expect(screen.getByRole('status').textContent).toMatch(/^Mission 1: First Contact\./);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' }));
  });

  it('replaying a procedural level keeps the same seeded board', async () => {
    const user = userEvent.setup();
    const initial = createGame({ level: 13, seed: 'andromeda' });
    const { controller } = mount({ gameState: initial, animations: false });
    const hint = callController(() => controller.showHint());
    expect(hint).not.toBeNull();
    const hintButton = screen.getByRole('button', {
      name: new RegExp(`^Beam ${SPECIES[hint.color].name}, `),
    });
    expect(hintButton).toBeEnabled();
    await user.click(hintButton);
    expect(controller.getEngineState().capturedCount).toBeGreaterThan(initial.capturedCount);
    await user.click(screen.getByRole('button', { name: 'Restart' }));
    const fresh = controller.getEngineState();
    expect(fresh.level).toBe(13);
    expect(fresh.procedural).toBe(true);
    expect(fresh.seed).toBe(initial.seed);
    expect(fresh.board).toEqual(initial.board);
    expect(fresh.capturedCount).toBe(initial.capturedCount);
    expect(fresh.movesLeft).toBe(initial.moves);
  });

  it('controller.nextLevel advances past a won mission with a fresh state', () => {
    const { controller, container } = mount({ gameState: createNearWinState(), animations: false });
    callController(() => controller.selectColor(1));
    expect(controller.getEngineState().status).toBe('won');
    const next = callController(() => controller.nextLevel());
    expect(next.level).toBe(2);
    expect(next.levelName).toBe('Moonbeam');
    expect(next.status).toBe('playing');
    expect(next.score).toBe(0);
    expect(next.movesLeft).toBe(7);
    expect(next.history).toHaveLength(0);
    expect(typeof next.seed).toBe('number');
    expect(controller.getUiState().overlay).toBeNull();
    expect(controller.getUiState().started).toBe(true);
    expect(screen.getByRole('status').textContent).toMatch(/^Mission 2: Moonbeam\./);
    expect(container.querySelector('[data-hud="level"]').textContent).toBe('2');
    expect(container.querySelector('[data-hud="level-name"]').textContent).toBe('Moonbeam');
  });

  it('startLevel builds a fresh level from config, forwards seeds and resets UI flags', () => {
    const { container, controller } = mountPlaying();
    callController(() => controller.showHint());
    callController(() => controller.openHelp());
    expect(controller.getUiState().overlay).toBe('help');
    expect(controller.getUiState().hint).not.toBeNull();
    const level4 = callController(() => controller.startLevel(4));
    const expected4 = createGame({ level: 4 });
    expect(level4.level).toBe(4);
    expect(level4.levelName).toBe('Cryo Pods');
    expect(level4.levelName).not.toBe('Nebula Drift');
    expect(level4.board).toEqual(expected4.board);
    expect(level4.movesLeft).toBe(expected4.moves);
    expect(level4.capturedCount).toBe(expected4.capturedCount);
    expect(container.querySelector('[data-hud="level"]').textContent).toBe('4');
    expect(container.querySelector('[data-hud="level-name"]').textContent).toBe('Cryo Pods');
    expect(controller.getUiState()).toMatchObject({
      started: true,
      helpOpen: false,
      levelsOpen: false,
      hint: null,
      flash: null,
      overlay: null,
    });

    const procedural = callController(() => controller.startLevel(13, { seed: 'vega' }));
    const expected13 = createGame({ level: 13, seed: 'vega' });
    expect(procedural.level).toBe(13);
    expect(procedural.procedural).toBe(true);
    expect(procedural.board).toEqual(expected13.board);
    expect(procedural.seed).toBe(expected13.seed);
  });

  it('startLevel normalises invalid level numbers to level 1', () => {
    const { controller } = mountPlaying();
    expect(callController(() => controller.startLevel(0)).level).toBe(1);
    expect(callController(() => controller.startLevel(-7)).level).toBe(1);
    expect(callController(() => controller.startLevel(Number.NaN)).level).toBe(1);
    expect(callController(() => controller.startLevel(2.9)).level).toBe(2);
  });

  it('controller.restartLevel returns a fresh campaign state and closes result overlays', () => {
    const { controller } = mount({ gameState: createNearWinState(), animations: false });
    callController(() => controller.selectColor(1));
    expect(controller.getUiState().overlay).toBe('win');
    const fresh = callController(() => controller.restartLevel());
    expect(fresh.level).toBe(1);
    expect(fresh.levelName).toBe('First Contact');
    expect(fresh.status).toBe('playing');
    expect(fresh.movesLeft).toBe(fresh.moves);
    expect(controller.getUiState().overlay).toBeNull();
    expect(controller.getUiState().started).toBe(true);
  });
});

describe('levels overlay', () => {
  it('lists unlocked missions with names, stars and aria-current, focusing the first level', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, {
      highestLevel: 5,
      bestScore: 900,
      starsByLevel: { 1: 3, 2: 2, 4: 1 },
    });
    const { container, controller } = mount({
      storage,
      gameState: createGame({ level: 2 }),
      animations: false,
    });
    await user.click(screen.getByRole('button', { name: 'Levels' }));
    const dialog = screen.getByRole('dialog', { name: 'Choose a level' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(container.querySelector('[data-overlay="levels"]')).not.toBeNull();
    const buttons = within(dialog).getAllByRole('button').filter((b) => b.hasAttribute('data-level'));
    expect(buttons.map((b) => b.getAttribute('data-level'))).toEqual(['1', '2', '3', '4', '5']);
    expect(buttons[0]).toHaveTextContent('First Contact');
    expect(buttons[1]).toHaveTextContent('Moonbeam');
    expect(buttons[2]).toHaveTextContent('Asteroid Alley');
    expect(buttons[3]).toHaveTextContent('Cryo Pods');
    expect(buttons[4]).toHaveTextContent('Nebula Drift');
    expect(document.activeElement).toBe(buttons[0]);
    expect(buttons[1]).toHaveAttribute('aria-current', 'true');
    expect(buttons[0]).not.toHaveAttribute('aria-current');
    expect(within(buttons[0]).getByRole('img', { name: '3 of 3 stars' })).toBeInTheDocument();
    expect(buttons[0].querySelectorAll('.star[data-filled="true"]')).toHaveLength(3);
    expect(within(buttons[1]).getByRole('img', { name: '2 of 3 stars' })).toBeInTheDocument();
    expect(buttons[1].querySelectorAll('.star[data-filled="true"]')).toHaveLength(2);
    expect(within(buttons[2]).getByRole('img', { name: '0 of 3 stars' })).toBeInTheDocument();
    expect(buttons[3].querySelectorAll('.star[data-filled="true"]')).toHaveLength(1);
    expect(controller.getUiState().overlay).toBe('levels');
  });

  it('choosing a level starts it, closes the overlay and focuses the palette', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 4, starsByLevel: { 1: 3 } });
    const { container, controller } = mount({
      storage,
      gameState: createGame({ level: 1 }),
      animations: false,
    });
    await user.click(screen.getByRole('button', { name: 'Levels' }));
    await user.click(container.querySelector('[data-level="3"]'));
    expect(controller.getEngineState().level).toBe(3);
    expect(controller.getEngineState().levelName).toBe('Asteroid Alley');
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(controller.getUiState().overlay).toBeNull();
    expect(container.querySelector('[data-hud="level"]').textContent).toBe('3');
    expect(container.querySelector('[data-hud="level-name"]').textContent).toBe('Asteroid Alley');
    expect(document.activeElement.classList.contains('species-button')).toBe(true);
    expect(document.activeElement.disabled).toBe(false);
  });

  it('closes with the Close button and Escape, restoring focus to the Levels trigger', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 3 });
    const { container } = mount({ storage, animations: false });
    await user.click(screen.getByRole('button', { name: 'Continue Level 3' }));
    const levelsTrigger = screen.getByRole('button', { name: 'Levels' });
    await user.click(levelsTrigger);
    expect(container.querySelector('[data-overlay="levels"]')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(document.activeElement).toBe(levelsTrigger);

    await user.click(levelsTrigger);
    expect(container.querySelector('[data-overlay="levels"]')).not.toBeNull();
    await user.keyboard('{Escape}');
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(document.activeElement).toBe(levelsTrigger);
  });
});
