import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { SPECIES, createGame, previewMove } from '../../src/game/index.js';
import { callController, createMemoryStorage, createNearLossState, createNearWinState, mount, mountPlaying, writeStoredProgress } from './helpers.jsx';

describe('board rendering', () => {
  it('renders one cell per board position with matching data attributes', () => {
    const { container, controller } = mountPlaying();
    const game = controller.getEngineState();
    const cells = container.querySelectorAll('.cell');
    expect(cells).toHaveLength(game.rows * game.cols);
    expect(game.rows).toBe(5);
    expect(cells[0]).toHaveAttribute('data-row', '0');
    expect(cells[0]).toHaveAttribute('data-col', '0');
    expect(cells[0]).toHaveAttribute('data-species', String(game.board[0][0]));
    expect(cells[0]).toHaveAttribute('data-captured', 'true');
    expect(cells[0]).toHaveAttribute('data-home', 'true');
    let capturedTotal = 0;
    for (let row = 0; row < game.rows; row += 1) {
      for (let col = 0; col < game.cols; col += 1) {
        const cell = container.querySelector(`[data-row="${row}"][data-col="${col}"]`);
        expect(cell).not.toBeNull();
        expect(cell).toHaveAttribute('data-species', String(game.board[row][col]));
        const isCaptured = Boolean(game.captured[row][col]);
        const captured = String(isCaptured);
        expect(cell).toHaveAttribute('data-captured', captured);
        expect(cell).toHaveAttribute('data-home', captured);
        if (isCaptured) {
          capturedTotal += 1;
          expect(cell.querySelector('.cell__dome')).not.toBeNull();
          expect(cell.querySelector('.cell__dock')).not.toBeNull();
          expect(cell.querySelector('.alien')).toHaveClass('alien--aboard');
        } else {
          expect(cell.querySelector('.cell__dome')).toBeNull();
          expect(cell.querySelector('.alien')).not.toHaveClass('alien--aboard');
        }
      }
    }
    expect(capturedTotal).toBe(3);
  });

  it('gives the board an image role with a descriptive live-updating summary', () => {
    const { controller, container } = mountPlaying();
    const board = screen.getByRole('img', { name: /Level 1 field, 5 by 5\. 3 of 25 aliens aboard\. Beam colour Zog\./ });
    expect(board).toHaveStyle({ '--rows': '5', '--cols': '5' });
    expect(container.querySelector('.board-section__beam')).toHaveTextContent('Beam: Zog · Lime');
    callController(() => controller.selectColor(1));
    const updated = container.querySelector('.board');
    expect(updated).toHaveAttribute(
      'aria-label',
      'Level 1 field, 5 by 5. 7 of 25 aliens aboard. Beam colour Blip.',
    );
    expect(container.querySelector('.board-section__beam')).toHaveTextContent('Beam: Blip · Sky');
  });

  it('renders species-specific aliens with eye counts and colour variables', () => {
    const { container } = mount({ gameState: createGame({ level: 9 }), animations: false });
    const pox = SPECIES[5];
    const firstAlien = container.querySelector('.cell .alien');
    expect(firstAlien).toHaveAttribute('data-species-id', pox.id);
    expect(firstAlien).toHaveAttribute('data-eyes', String(pox.eyes));
    expect(firstAlien.getAttribute('style')).toContain(`--species-hex: ${pox.hex}`);
    const blip = container.querySelector('.cell[data-species="1"] .alien');
    expect(blip).toHaveAttribute('data-species-id', 'blip');
    expect(blip).toHaveAttribute('data-eyes', '1');
    expect(blip.querySelectorAll('circle[fill="#ffffff"][stroke]')).toHaveLength(1);
    const zap = container.querySelector('.cell[data-species="2"] .alien');
    expect(zap).toHaveAttribute('data-species-id', 'zap');
    expect(zap).toHaveAttribute('data-eyes', '3');
    expect(zap.querySelectorAll('circle[fill="#ffffff"][stroke]')).toHaveLength(3);
  });
});

describe('HUD', () => {
  it('shows initial mission values, progress bar and streak multiplier', () => {
    const { container } = mountPlaying();
    const hud = container.querySelector('.hud');
    expect(within(hud).getByText('Fuel left')).toBeInTheDocument();
    expect(within(hud).getByText('Rescued')).toBeInTheDocument();
    expect(within(hud).getByText('Swarm streak')).toBeInTheDocument();
    expect(container.querySelector('[data-hud="level"]').textContent).toBe('1');
    expect(container.querySelector('[data-hud="level-name"]').textContent).toBe('First Contact');
    expect(container.querySelector('[data-hud="tagline"]').textContent).toMatch(/first scattered scouts/);
    expect(container.querySelector('[data-hud="moves"]').textContent).toBe('6');
    expect(container.querySelector('[data-hud="moves"]')).not.toHaveAttribute('data-low');
    expect(container.querySelector('[data-hud="captured"]').textContent).toBe('3');
    expect(container.querySelector('[data-hud="total"]').textContent).toBe('25');
    expect(container.querySelector('[data-hud="score"]').textContent).toBe('0');
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('0');
    expect(container.querySelector('[data-hud="streak"]').textContent).toBe('×1');
    expect(container.querySelector('.hud-card--streak')).not.toHaveAttribute('data-active');
    const progress = screen.getByRole('progressbar', { name: 'Aliens rescued' });
    expect(progress).toHaveAttribute('aria-valuemin', '0');
    expect(progress).toHaveAttribute('aria-valuemax', '25');
    expect(progress).toHaveAttribute('aria-valuenow', '3');
    expect(container.querySelector('[data-hud="progress-fill"]')).toHaveStyle({ width: '12%' });
  });

  it('reflects stored best score from progress', () => {
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { bestScore: 540, highestLevel: 2 });
    const { container } = mount({ storage, gameState: createGame({ level: 2 }), animations: false });
    expect(container.querySelector('[data-hud="best"]').textContent).toBe('540');
    expect(container.querySelector('[data-hud="level-name"]').textContent).toBe('Moonbeam');
  });

  it('marks low fuel when three or fewer moves remain', () => {
    const { container } = mount({ gameState: createNearLossState(), animations: false });
    const moves = container.querySelector('[data-hud="moves"]');
    expect(moves.textContent).toBe('1');
    expect(moves).toHaveAttribute('data-low', 'true');
    expect(container.querySelector('.hud-card--fuel')).toHaveClass('hud-card--low');
  });

  it('shows active streak styling and multiplier when a swarm streak is running', () => {
    const base = createGame({ level: 1 });
    const { container } = mount({
      gameState: { ...base, streak: 2, maxStreak: 2 },
      animations: false,
    });
    expect(container.querySelector('[data-hud="streak"]').textContent).toBe('×3');
    expect(container.querySelector('.hud-card--streak')).toHaveAttribute('data-active', 'true');
  });

});

describe('species palette', () => {
  it('renders one button per active species with names, colours, keys and previews', () => {
    const { container } = mountPlaying();
    const palette = container.querySelector('.palette');
    const buttons = palette.querySelectorAll('.species-button');
    expect(buttons).toHaveLength(3);
    expect(palette).toHaveAttribute('aria-label', 'Charge the homing beam');
    expect(buttons[0]).toHaveAttribute('data-species', '0');
    expect(buttons[1]).toHaveAttribute('data-species', '1');
    expect(buttons[2]).toHaveAttribute('data-species', '2');
    expect(within(buttons[0]).getByText('Zog')).toBeInTheDocument();
    expect(within(buttons[0]).getByText('Lime')).toBeInTheDocument();
    expect(within(buttons[1]).getByText('Blip')).toBeInTheDocument();
    expect(within(buttons[1]).getByText('Sky')).toBeInTheDocument();
    expect(within(buttons[2]).getByText('Zap')).toBeInTheDocument();
    expect(within(buttons[2]).getByText('Sun')).toBeInTheDocument();
    expect(within(buttons[0]).getByText('1')).toBeInTheDocument();
    expect(within(buttons[1]).getByText('2')).toBeInTheDocument();
    expect(within(buttons[2]).getByText('3')).toBeInTheDocument();
    expect(container.querySelector('[data-preview="0"]').textContent).toBe('+0');
    expect(container.querySelector('[data-preview="1"]').textContent).toBe('+4');
    expect(container.querySelector('[data-preview="2"]').textContent).toBe('+9');
  });

  it('labels every palette button with species, colour and preview outcome', () => {
    const { container } = mountPlaying();
    const zog = screen.getByRole('button', { name: 'Beam Zog, Lime: would rescue 0 aliens' });
    const blip = screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' });
    const zap = screen.getByRole('button', { name: 'Beam Zap, Sun: would rescue 9 aliens' });
    expect(zog).toHaveAttribute('data-species', '0');
    expect(blip).toHaveAttribute('data-species', '1');
    expect(zap).toHaveAttribute('data-species', '2');
    expect(zog).toBeDisabled();
    expect(zog).toHaveClass('is-beam');
    expect(zog).not.toHaveAttribute('data-hint');
    expect(blip).toBeEnabled();
    expect(blip).toHaveAttribute('aria-keyshortcuts', '2');
    expect(zap).toBeEnabled();
    expect(container.querySelectorAll('.palette button')).toHaveLength(3);
  });

  it('supports six species with previews and disabled states matching the engine', () => {
    const { container, controller } = mount({ gameState: createGame({ level: 9 }), animations: false });
    const game = controller.getEngineState();
    const buttons = container.querySelectorAll('.species-button');
    expect(buttons).toHaveLength(6);
    for (let i = 0; i < 6; i += 1) {
      const preview = previewMove(game, i);
      const button = container.querySelector(`.species-button[data-species="${i}"]`);
      const plural = preview.count === 1 ? '' : 's';
      expect(button.getAttribute('aria-label')).toBe(
        `Beam ${SPECIES[i].name}, ${SPECIES[i].colorName}: would rescue ${preview.count} alien${plural}`,
      );
      expect(container.querySelector(`[data-preview="${i}"]`).textContent).toBe(`+${preview.count}`);
      expect(within(button).getByText(SPECIES[i].name)).toBeInTheDocument();
      expect(within(button).getByText(SPECIES[i].colorName)).toBeInTheDocument();
      if (i === game.beamColor || preview.count === 0) {
        expect(button).toBeDisabled();
      } else {
        expect(button).toBeEnabled();
      }
    }
    for (let i = 0; i < 6; i += 1) {
      const avatarAlien = container.querySelector(`.species-button[data-species="${i}"] .alien`);
      expect(avatarAlien).toHaveAttribute('data-eyes', String(SPECIES[i].eyes));
    }
  });

  it('supports custom two-species boards with matching previews and progress', () => {
    const { container } = mount({ gameState: createNearWinState(), animations: false });
    const buttons = container.querySelectorAll('.species-button');
    expect(buttons).toHaveLength(2);
    expect(within(buttons[0]).getByText('Zog')).toBeInTheDocument();
    expect(within(buttons[1]).getByText('Blip')).toBeInTheDocument();
    expect(buttons[0]).toBeDisabled();
    expect(buttons[1]).toBeEnabled();
    expect(container.querySelector('[data-preview="1"]').textContent).toBe('+3');
    expect(container.querySelector('[data-hud="captured"]').textContent).toBe('1');
    expect(container.querySelector('[data-hud="total"]').textContent).toBe('4');
    expect(container.querySelector('[data-hud="progress-fill"]')).toHaveStyle({ width: '25%' });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '4');
  });
});
