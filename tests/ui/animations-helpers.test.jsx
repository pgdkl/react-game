import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent } from '@testing-library/react';
import { createGame, SPECIES } from '../../src/game/index.js';
import { buildBoardSummary } from '../../src/components/Board.jsx';
import {
  callController,
  createMemoryStorage,
  mount,
  mountPlaying,
} from './helpers.jsx';
import {
  OVERLAY,
  computeOverlay,
  computeOverlayFromState,
  isDismissibleOverlay,
  isOverlayOpen,
  isResultOverlay,
} from '../../src/utils/overlay.js';
import {
  DEFAULT_STATUS_MESSAGE,
  formatMultiplier,
  missionIntroMessage,
  normalizeStars,
  pluralize,
  progressPercent,
  starsLabel,
} from '../../src/utils/format.js';
import {
  hasBlockingModifier,
  isEditableTarget,
  resolveShortcut,
} from '../../src/utils/keyboard.js';
import { beamStyle, eyesLabel, getSpecies, speciesStyle } from '../../src/utils/species.js';
import {
  clearRememberedFocusTarget,
  focusElement,
  focusFirstEnabledSpecies,
  focusSelector,
  getFocusableElements,
  getRememberedFocusTarget,
  rememberFocusTarget,
  trapTabKey,
} from '../../src/utils/focus.js';
import { captureCellKey } from '../../src/hooks/useCaptureFlash.js';

describe('pure UI helpers', () => {
  it('computes overlay priority and classifies overlays', () => {
    expect(computeOverlay({ started: false, helpOpen: true }, 'playing')).toBe('start');
    expect(computeOverlay({ started: false }, 'won')).toBe('start');
    expect(computeOverlay({ started: true, helpOpen: true, levelsOpen: true }, 'lost')).toBe('help');
    expect(computeOverlay({ started: true, levelsOpen: true }, 'won')).toBe('levels');
    expect(computeOverlay({ started: true }, 'won')).toBe('win');
    expect(computeOverlay({ started: true }, 'lost')).toBe('lose');
    expect(computeOverlay({ started: true }, 'playing')).toBeNull();
    expect(computeOverlay(null, 'playing')).toBe('start');
    expect(computeOverlayFromState({ ui: { started: true }, game: { status: 'lost' } })).toBe('lose');
    expect(computeOverlayFromState({ ui: { started: false }, game: null })).toBe('start');
    expect(computeOverlayFromState(null)).toBe('start');
    expect(Object.isFrozen(OVERLAY)).toBe(true);
    expect(OVERLAY).toEqual({ START: 'start', HELP: 'help', LEVELS: 'levels', WIN: 'win', LOSE: 'lose' });
    expect(isDismissibleOverlay('help')).toBe(true);
    expect(isDismissibleOverlay('levels')).toBe(true);
    expect(isDismissibleOverlay('start')).toBe(false);
    expect(isDismissibleOverlay('win')).toBe(false);
    expect(isDismissibleOverlay(null)).toBe(false);
    expect(isResultOverlay('win')).toBe(true);
    expect(isResultOverlay('lose')).toBe(true);
    expect(isResultOverlay('levels')).toBe(false);
    expect(isOverlayOpen('lose')).toBe(true);
    expect(isOverlayOpen(null)).toBe(false);
  });

  it('formats multipliers, progress, stars, intros and cell keys', () => {
    expect(formatMultiplier(0)).toBe('×1');
    expect(formatMultiplier(1)).toBe('×2');
    expect(formatMultiplier(3)).toBe('×4');
    expect(formatMultiplier(4)).toBe('×5');
    expect(formatMultiplier(99)).toBe('×5');
    expect(formatMultiplier(-2)).toBe('×1');
    expect(formatMultiplier(Number.NaN)).toBe('×1');

    expect(progressPercent(3, 25)).toBe(12);
    expect(progressPercent(16, 25)).toBe(64);
    expect(progressPercent(25, 25)).toBe(100);
    expect(progressPercent(30, 25)).toBe(100);
    expect(progressPercent(-4, 25)).toBe(0);
    expect(progressPercent(4, 0)).toBe(0);
    expect(progressPercent('x', 25)).toBe(0);
    expect(progressPercent(4, Number.NaN)).toBe(0);

    expect(normalizeStars(2)).toBe(2);
    expect(normalizeStars(3.9)).toBe(3);
    expect(normalizeStars(-2)).toBe(0);
    expect(normalizeStars(9)).toBe(3);
    expect(normalizeStars('2')).toBe(0);
    expect(starsLabel(0)).toBe('0 out of 3 stars');
    expect(starsLabel(2)).toBe('2 out of 3 stars');

    expect(missionIntroMessage({ level: 5, levelName: 'Nebula Drift' })).toBe(
      'Mission 5: Nebula Drift. Charge the homing beam to rescue every alien before the fuel runs out.',
    );
    expect(missionIntroMessage(null)).toMatch(/^Mission 1: Level 1\./);
    expect(pluralize(1, 'alien')).toBe('1 alien');
    expect(pluralize(3, 'alien')).toBe('3 aliens');
    expect(pluralize(2, 'species', 'species')).toBe('2 species');
    expect(DEFAULT_STATUS_MESSAGE).toMatch(/Pick a species/);
    expect(captureCellKey(2, 7)).toBe('2:7');
  });

  it('resolves keyboard shortcuts with overlay, modifier and editable rules', () => {
    const ctx = { overlay: null, started: true, status: 'playing', speciesCount: 3 };
    const key = (k, extra = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, defaultPrevented: false, target: null, ...extra });

    expect(resolveShortcut(key('1'), ctx)).toEqual({ type: 'color', color: 0 });
    expect(resolveShortcut(key('3'), ctx)).toEqual({ type: 'color', color: 2 });
    expect(resolveShortcut(key('4'), ctx)).toBeNull();
    expect(resolveShortcut(key('0'), ctx)).toBeNull();
    expect(resolveShortcut(key('9'), ctx)).toBeNull();
    expect(resolveShortcut(key('u'), ctx)).toEqual({ type: 'undo' });
    expect(resolveShortcut(key('U'), ctx)).toEqual({ type: 'undo' });
    expect(resolveShortcut(key('h'), ctx)).toEqual({ type: 'hint' });
    expect(resolveShortcut(key('H'), ctx)).toEqual({ type: 'hint' });
    expect(resolveShortcut(key('r'), ctx)).toEqual({ type: 'restart' });
    expect(resolveShortcut(key('R'), ctx)).toEqual({ type: 'restart' });
    expect(resolveShortcut(key('Enter'), ctx)).toBeNull();
    expect(resolveShortcut(key(' '), ctx)).toBeNull();
    expect(resolveShortcut(key('Escape'), ctx)).toBeNull();
    expect(resolveShortcut(key('1', { defaultPrevented: true }), ctx)).toBeNull();
    expect(resolveShortcut(key('U', { shiftKey: true }), ctx)).toEqual({ type: 'undo' });

    expect(resolveShortcut(null, ctx)).toBeNull();
    expect(resolveShortcut(key('2', { ctrlKey: true }), ctx)).toBeNull();
    expect(resolveShortcut(key('2', { metaKey: true }), ctx)).toBeNull();
    expect(resolveShortcut(key('2', { altKey: true }), ctx)).toBeNull();
    expect(hasBlockingModifier({ ctrlKey: true })).toBe(true);
    expect(hasBlockingModifier({ metaKey: true })).toBe(true);
    expect(hasBlockingModifier({ altKey: true })).toBe(true);
    expect(hasBlockingModifier({ shiftKey: true })).toBe(false);
    expect(hasBlockingModifier(null)).toBe(false);

    expect(resolveShortcut(key('Escape'), { ...ctx, overlay: 'help' })).toEqual({ type: 'close-overlay' });
    expect(resolveShortcut(key('Escape'), { ...ctx, overlay: 'levels' })).toEqual({ type: 'close-overlay' });
    expect(resolveShortcut(key('2'), { ...ctx, overlay: 'help' })).toBeNull();
    expect(resolveShortcut(key('Escape'), { ...ctx, overlay: 'win' })).toBeNull();
    expect(resolveShortcut(key('Escape'), { ...ctx, overlay: 'start' })).toBeNull();
    expect(resolveShortcut(key('2'), { ...ctx, overlay: 'lose' })).toBeNull();
    expect(resolveShortcut(key('2'), { ...ctx, started: false })).toBeNull();
    expect(resolveShortcut(key('2'), { ...ctx, status: 'won' })).toBeNull();
    expect(resolveShortcut(key('u'), { ...ctx, status: 'lost' })).toBeNull();
    expect(resolveShortcut(key('2'), { ...ctx, speciesCount: 1 })).toBeNull();

    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    const child = document.createElement('span');
    editable.appendChild(child);
    const locked = document.createElement('div');
    locked.setAttribute('contenteditable', 'false');
    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(textarea)).toBe(true);
    expect(isEditableTarget(select)).toBe(true);
    expect(isEditableTarget(editable)).toBe(true);
    expect(isEditableTarget(child)).toBe(true);
    expect(isEditableTarget(locked)).toBe(false);
    expect(isEditableTarget(document.createElement('button'))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
    expect(resolveShortcut(key('2', { target: input }), ctx)).toBeNull();
    expect(resolveShortcut(key('2', { target: child }), ctx)).toBeNull();
  });

  it('resolves species metadata and CSS custom properties', () => {
    expect(getSpecies(0)).toBe(SPECIES[0]);
    expect(getSpecies(SPECIES[3])).toBe(SPECIES[3]);
    expect(getSpecies(99)).toBe(SPECIES[0]);
    expect(getSpecies(-1)).toBe(SPECIES[0]);
    expect(getSpecies(null)).toBe(SPECIES[0]);
    expect(speciesStyle(2)).toEqual({
      '--species-hex': SPECIES[2].hex,
      '--species-dark': SPECIES[2].dark,
      '--species-accent': SPECIES[2].accent,
    });
    expect(speciesStyle(1, { '--i': 4 })).toMatchObject({ '--species-hex': SPECIES[1].hex, '--i': 4 });
    expect(beamStyle(4)).toEqual({ '--beam-hex': SPECIES[4].hex, '--beam-dark': SPECIES[4].dark });
    expect(eyesLabel(1)).toBe('1 eye');
    expect(eyesLabel(2)).toBe('2 eyes');
    expect(eyesLabel(3)).toBe('3 eyes');
    expect(eyesLabel(Number.NaN)).toBe('1 eye');
  });

  it('manages focus order, trap wrapping, palette focus and remembered triggers', () => {
    const container = document.createElement('div');
    container.innerHTML = [
      '<button id="a">A</button>',
      '<button id="b" disabled>B</button>',
      '<button id="c" tabindex="-1">C</button>',
      '<button id="hidden" hidden>Hidden</button>',
      '<a id="e" href="#x">E</a>',
      '<input id="f" />',
    ].join('');
    document.body.appendChild(container);
    try {
      const focusables = getFocusableElements(container);
      expect(focusables.map((el) => el.id)).toEqual(['a', 'e', 'f']);
      expect(focusElement(container.querySelector('#b'))).toBe(false);
      expect(focusElement(container.querySelector('#a'))).toBe(true);
      expect(document.activeElement.id).toBe('a');
      expect(focusSelector(container, '#e').id).toBe('e');
      expect(document.activeElement.id).toBe('e');
      focusElement(container.querySelector('#a'));

      const event = { key: 'Tab', shiftKey: true, preventDefault: vi.fn() };
      expect(trapTabKey(event, container)).toBe(true);
      expect(event.preventDefault).toHaveBeenCalledTimes(1);
      expect(document.activeElement.id).toBe('f');

      const forward = { key: 'Tab', shiftKey: false, preventDefault: vi.fn() };
      expect(trapTabKey(forward, container)).toBe(true);
      expect(forward.preventDefault).toHaveBeenCalledTimes(1);
      expect(document.activeElement.id).toBe('a');

      expect(trapTabKey({ key: 'Tab', shiftKey: false, preventDefault: vi.fn() }, container)).toBe(false);
      expect(trapTabKey({ key: 'Escape', shiftKey: false, preventDefault: vi.fn() }, container)).toBe(false);

      clearRememberedFocusTarget();
      rememberFocusTarget(container.querySelector('#a'));
      expect(getRememberedFocusTarget()).toBe(container.querySelector('#a'));
      const overlay = document.createElement('div');
      overlay.setAttribute('data-overlay', 'help');
      const inside = document.createElement('button');
      overlay.appendChild(inside);
      container.appendChild(overlay);
      rememberFocusTarget(inside);
      expect(getRememberedFocusTarget()).toBe(container.querySelector('#a'));
      clearRememberedFocusTarget();
      expect(getRememberedFocusTarget()).toBeNull();

      const palette = document.createElement('div');
      palette.className = 'palette';
      palette.innerHTML = '<button class="species-button" disabled>One</button><button class="species-button">Two</button>';
      container.appendChild(palette);
      expect(focusFirstEnabledSpecies(container)).toBe(palette.querySelectorAll('.species-button')[1]);
      expect(document.activeElement.textContent).toBe('Two');
    } finally {
      container.remove();
    }
  });
});

describe('animation data attributes and timers', () => {
  it('marks the app root with data-animations on or off and keeps overlays separate', () => {
    const on = mount();
    expect(on.container.querySelector('.app')).toHaveAttribute('data-animations', 'on');
    expect(on.container.querySelector('.app')).not.toHaveAttribute('data-overlay');
    expect(on.container.querySelector('[data-overlay="start"]')).not.toBeNull();
    on.cleanup();

    const off = mount({ animations: false });
    expect(off.container.querySelector('.app')).toHaveAttribute('data-animations', 'off');
    expect(off.container.querySelector('[data-overlay="start"]')).not.toBeNull();
  });

  it('adds cell--new and board capture classes after a move, then cleans them up on a timer', () => {
    vi.useFakeTimers();
    try {
      const entry = mount({
        gameState: createGame({ level: 1 }),
        animations: true,
        storage: createMemoryStorage(),
      });
      const blip = entry.container.querySelector('.species-button[data-species="1"]');
      fireEvent.click(blip);

      const fresh = entry.container.querySelectorAll('.cell--new');
      expect(fresh).toHaveLength(4);
      fresh.forEach((cell) => expect(cell).toHaveAttribute('data-captured', 'true'));
      expect(entry.container.querySelector('.board-frame')).toHaveClass('board-frame--capture');
      expect(entry.container.querySelector('.board')).toHaveClass('board--capture');
      expect(entry.container.querySelector('.hud-card--score .hud-card__number')).toHaveClass('is-bumping');

      act(() => {
        vi.advanceTimersByTime(520);
      });
      expect(entry.container.querySelectorAll('.cell--new')).toHaveLength(0);
      expect(entry.container.querySelector('.board-frame')).not.toHaveClass('board-frame--capture');
      expect(entry.container.querySelector('.board')).not.toHaveClass('board--capture');
      expect(entry.container.querySelector('.hud-card--score .hud-card__number')).not.toHaveClass('is-bumping');
      entry.cleanup();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('skips capture and score bump classes and timers when animations are disabled', () => {
    vi.useFakeTimers();
    try {
      const entry = mount({
        gameState: createGame({ level: 1 }),
        animations: false,
        storage: createMemoryStorage(),
      });
      fireEvent.click(entry.container.querySelector('.species-button[data-species="1"]'));
      expect(entry.controller.getEngineState().capturedCount).toBe(7);
      expect(entry.container.querySelectorAll('.cell--new')).toHaveLength(0);
      expect(entry.container.querySelector('.board-frame')).not.toHaveClass('board-frame--capture');
      expect(entry.container.querySelector('.hud-card--score .hud-card__number')).not.toHaveClass('is-bumping');
      expect(entry.controller.getUiState().flash).toMatchObject({ kind: 'capture', count: 4 });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('flashes invalid state on palette and board until the timer expires', () => {
    vi.useFakeTimers();
    try {
      const entry = mount({
        gameState: createGame({ level: 1 }),
        animations: true,
        storage: createMemoryStorage(),
      });
      act(() => {
        entry.controller.selectColor(0);
      });
      expect(entry.container.querySelector('.palette')).toHaveClass('is-invalid');
      expect(entry.container.querySelector('.board-frame')).toHaveClass('is-invalid');
      act(() => {
        vi.advanceTimersByTime(460);
      });
      expect(entry.container.querySelector('.palette')).not.toHaveClass('is-invalid');
      expect(entry.container.querySelector('.board-frame')).not.toHaveClass('is-invalid');
      entry.cleanup();
      expect(vi.getTimerCount()).toBe(0);

      const quiet = mount({
        gameState: createGame({ level: 1 }),
        animations: false,
        storage: createMemoryStorage(),
      });
      callController(() => quiet.controller.selectColor(0));
      expect(quiet.container.querySelector('.palette')).not.toHaveClass('is-invalid');
      expect(quiet.container.querySelector('.board-frame')).not.toHaveClass('is-invalid');
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears pending capture and flash timers when the controller is destroyed', () => {
    vi.useFakeTimers();
    try {
      const entry = mount({
        gameState: createGame({ level: 1 }),
        animations: true,
        storage: createMemoryStorage(),
      });
      fireEvent.click(entry.container.querySelector('.species-button[data-species="1"]'));
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      expect(entry.controller.destroy).toBeTypeOf('function');
      entry.cleanup();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('builds an accessible board summary for any board size and beam colour', () => {
    const game = createGame({ level: 1 });
    expect(buildBoardSummary(game)).toBe(
      'Level 1 field, 5 by 5. 3 of 25 aliens aboard. Beam colour Zog.',
    );
    expect(
      buildBoardSummary({ ...game, level: 4, cols: 7, rows: 7, capturedCount: 10, totalAliens: 49, beamColor: 3 }),
    ).toBe(`Level 4 field, 7 by 7. 10 of 49 aliens aboard. Beam colour ${SPECIES[3].name}.`);
  });
});
