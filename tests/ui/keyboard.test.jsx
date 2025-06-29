import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  callController,
  createMemoryStorage,
  createNearLossState,
  createNearWinState,
  mount,
  mountPlaying,
  writeStoredProgress,
} from './helpers.jsx';

describe('keyboard shortcuts during play', () => {
  it('digit keys 1–6 charge species and reject unavailable colours informatively', async () => {
    const user = userEvent.setup();
    const { controller } = mountPlaying();
    await user.keyboard('1');
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getUiState().announcement).toBe('The beam is already Zog.');
    expect(controller.getUiState().flash).toMatchObject({ kind: 'invalid', reason: 'same-color' });

    await user.keyboard('2');
    expect(controller.getEngineState().capturedCount).toBe(7);
    expect(controller.getEngineState().movesLeft).toBe(5);
    expect(controller.getEngineState().score).toBe(110);
    expect(controller.getUiState().announcement).toMatch(/Rescued 4 Blips for 110 points/);

    await user.keyboard('3');
    expect(controller.getEngineState().capturedCount).toBe(16);
    expect(controller.getEngineState().movesLeft).toBe(4);
    expect(controller.getEngineState().score).toBe(500);
  });

  it('ignores digits beyond the active species count', async () => {
    const user = userEvent.setup();
    const { controller } = mountPlaying();
    await user.keyboard('4');
    await user.keyboard('5');
    await user.keyboard('6');
    await user.keyboard('0');
    await user.keyboard('7');
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getUiState().flash).toBeNull();
    expect(controller.getUiState().announcement).toBe('');

    await user.keyboard('2');
    expect(controller.getEngineState().capturedCount).toBe(7);
  });

  it('H shows a hint, U undoes and R restarts with the matching announcements', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    await user.keyboard('2');
    expect(controller.getEngineState().capturedCount).toBe(7);

    await user.keyboard('h');
    expect(controller.getUiState().hint).not.toBeNull();
    expect(container.querySelectorAll('[data-hint="true"]')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toMatch(/^Hint: charge the beam to /);
    expect(controller.getEngineState().movesLeft).toBe(5);

    await user.keyboard('u');
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getEngineState().score).toBe(0);
    expect(controller.getUiState().hint).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Undid the last move. Fuel 6 left. Score 0.');

    await user.keyboard('u');
    expect(screen.getByRole('status').textContent).toBe('Nothing to undo yet.');
    expect(controller.getUiState().flash).toMatchObject({ kind: 'invalid', reason: 'no-history' });

    await user.keyboard('2');
    await user.keyboard('r');
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getEngineState().score).toBe(0);
    expect(controller.getUiState().hint).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(/^Mission 1: First Contact\./);
    expect(document.activeElement.classList.contains('species-button')).toBe(true);
  });

  it('accepts uppercase letter shortcuts', async () => {
    const user = userEvent.setup();
    const { controller } = mountPlaying();
    await user.keyboard('2');
    expect(controller.getEngineState().capturedCount).toBe(7);
    await user.keyboard('{Shift>}U{/Shift}');
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getEngineState().movesLeft).toBe(6);
  });

  it('ignores shortcuts combined with Ctrl, Meta or Alt', async () => {
    const { controller } = mountPlaying();
    fireEvent.keyDown(window, { key: '2', ctrlKey: true });
    fireEvent.keyDown(window, { key: '2', metaKey: true });
    fireEvent.keyDown(window, { key: '2', altKey: true });
    fireEvent.keyDown(window, { key: 'h', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'r', metaKey: true });
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getUiState().hint).toBeNull();
    expect(controller.getUiState().flash).toBeNull();

    fireEvent.keyDown(window, { key: '2' });
    expect(controller.getEngineState().capturedCount).toBe(7);
    fireEvent.keyDown(window, { key: 'u', ctrlKey: true });
    expect(controller.getEngineState().capturedCount).toBe(7);
    fireEvent.keyDown(window, { key: 'U' });
    expect(controller.getEngineState().capturedCount).toBe(3);
  });

  it('ignores shortcuts originating from inputs, textareas, selects and contenteditable hosts', async () => {
    const { controller } = mountPlaying();
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    editable.innerHTML = '<span>editable text</span>';
    document.body.append(input, textarea, select, editable);

    fireEvent.keyDown(input, { key: '2', bubbles: true });
    fireEvent.keyDown(textarea, { key: 'h', bubbles: true });
    fireEvent.keyDown(select, { key: 'r', bubbles: true });
    fireEvent.keyDown(editable.firstChild, { key: '2', bubbles: true });
    fireEvent.keyDown(editable, { key: 'u', bubbles: true });
    expect(controller.getEngineState().movesLeft).toBe(6);
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(controller.getUiState().hint).toBeNull();
    expect(controller.getUiState().flash).toBeNull();

    fireEvent.keyDown(window, { key: '2' });
    expect(controller.getEngineState().capturedCount).toBe(7);
    input.remove();
    textarea.remove();
    select.remove();
    editable.remove();
  });

  it('still allows native Enter activation on focused buttons', async () => {
    const user = userEvent.setup();
    const { controller } = mountPlaying();
    const button = screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 4 aliens' });
    act(() => button.focus());
    await user.keyboard('{Enter}');
    expect(controller.getEngineState().capturedCount).toBe(7);
    expect(controller.getEngineState().movesLeft).toBe(5);
  });

  it('Escape closes help and levels but ignores other shortcuts while a dialog is open', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    await user.click(screen.getByRole('button', { name: 'How to play' }));
    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: 'u' });
    expect(controller.getEngineState().capturedCount).toBe(3);
    expect(container.querySelector('[data-overlay="help"]')).not.toBeNull();
    await user.keyboard('{Escape}');
    expect(container.querySelector('[data-overlay]')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Levels' }));
    expect(container.querySelector('[data-overlay="levels"]')).not.toBeNull();
    fireEvent.keyDown(window, { key: '2' });
    expect(controller.getEngineState().capturedCount).toBe(3);
    await user.keyboard('{Escape}');
    expect(container.querySelector('[data-overlay]')).toBeNull();
  });

  it('ignores game shortcuts on start, win and lose overlays', async () => {
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 2 });
    const startMount = mount({ storage, animations: false });
    const startBefore = startMount.controller.getEngineState();
    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: 'h' });
    fireEvent.keyDown(window, { key: 'r' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(startMount.controller.getEngineState()).toBe(startBefore);
    expect(startMount.container.querySelector('[data-overlay="start"]')).not.toBeNull();
    startMount.cleanup();

    const winMount = mount({ gameState: createNearWinState(), animations: false, storage: createMemoryStorage() });
    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 3 aliens' }),
    );
    const wonBefore = winMount.controller.getEngineState();
    for (const key of ['2', 'u', 'h', 'r', 'Escape']) {
      fireEvent.keyDown(window, { key });
    }
    expect(winMount.controller.getEngineState()).toBe(wonBefore);
    expect(winMount.container.querySelector('[data-overlay="win"]')).not.toBeNull();
    winMount.cleanup();

    const loseMount = mount({ gameState: createNearLossState(), animations: false, storage: createMemoryStorage() });
    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Beam Blip, Sky: would rescue 2 aliens' }),
    );
    const lostBefore = loseMount.controller.getEngineState();
    for (const key of ['2', 'u', 'h', 'r', 'Escape']) {
      fireEvent.keyDown(window, { key });
    }
    expect(loseMount.controller.getEngineState()).toBe(lostBefore);
    expect(loseMount.container.querySelector('[data-overlay="lose"]')).not.toBeNull();
  });

  it('removes the window listener when the controller is destroyed', () => {
    const { controller } = mountPlaying();
    const spy = vi.fn();
    act(() => {
      controller.destroy();
    });
    controller.selectColor = spy;
    controller.restartLevel = spy;
    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: 'r' });
    fireEvent.keyDown(window, { key: 'u' });
    expect(spy).not.toHaveBeenCalled();
  });
});
