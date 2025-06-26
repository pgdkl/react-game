import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SPECIES } from '../../src/game/index.js';
import {
  createMemoryStorage,
  mount,
  mountPlaying,
  writeStoredProgress,
} from './helpers.jsx';

describe('help dialog accessibility', () => {
  it('opens from the header with dialog semantics and locks the background', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    const trigger = screen.getByRole('button', { name: 'How to play' });
    expect(trigger).toBeEnabled();
    await user.click(trigger);

    const overlay = container.querySelector('[data-overlay="help"]');
    expect(overlay).not.toBeNull();
    const dialog = screen.getByRole('dialog', { name: 'How to play' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'help-title');
    expect(document.getElementById('help-title')).toHaveTextContent('How to play');
    expect(controller.getUiState().overlay).toBe('help');
    const closeButton = screen.getByRole('button', { name: 'Got it' });
    expect(closeButton).toHaveAttribute('data-action', 'close-help');
    expect(document.activeElement).toBe(closeButton);
    container.querySelectorAll('.species-button').forEach((button) => {
      expect(button).toBeDisabled();
    });
    container.querySelectorAll('.tool-button').forEach((button) => {
      expect(button).toBeDisabled();
    });
  });

  it('lists rules, all six species, scoring and keyboard controls', async () => {
    const user = userEvent.setup();
    mountPlaying();
    await user.click(screen.getByRole('button', { name: 'How to play' }));
    const dialog = screen.getByRole('dialog', { name: 'How to play' });
    const scoped = within(dialog);
    expect(scoped.getByText(/Charge the beam\./)).toBeInTheDocument();
    expect(scoped.getByText(/Rescue a species\./)).toBeInTheDocument();
    expect(scoped.getByText(/Win or lose\./)).toBeInTheDocument();
    for (const species of SPECIES) {
      expect(scoped.getByText(species.name)).toBeInTheDocument();
      expect(scoped.getByText(new RegExp(`${species.colorName} · ${species.eyes} eye`))).toBeInTheDocument();
    }
    expect(scoped.getAllByRole('listitem').length).toBeGreaterThanOrEqual(18);
    expect(scoped.getByText(/Swarm streak:/)).toBeInTheDocument();
    expect(scoped.getByText(/Fuel bonus:/)).toBeInTheDocument();
    expect(scoped.getByText(/Stars:/)).toBeInTheDocument();
    expect(dialog).toHaveTextContent('1–6');
    expect(dialog).toHaveTextContent('Esc');
  });

  it('closes with Got it and restores focus to the header trigger', async () => {
    const user = userEvent.setup();
    const { container, controller } = mountPlaying();
    const trigger = screen.getByRole('button', { name: 'How to play' });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Got it' }));
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(controller.getUiState().overlay).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(trigger).toBeEnabled();
    container.querySelectorAll('.species-button').forEach((button) => {
      if (button.getAttribute('data-species') === '1') {
        expect(button).toBeEnabled();
      }
    });
  });

  it('closes on Escape and backdrop click but not on clicks inside the dialog', async () => {
    const user = userEvent.setup();
    const { container } = mountPlaying();
    const trigger = screen.getByRole('button', { name: 'How to play' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'How to play' });
    await user.click(within(dialog).getByRole('heading', { name: 'How to play' }));
    expect(container.querySelector('[data-overlay="help"]')).not.toBeNull();
    await user.keyboard('{Escape}');
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    const overlay = container.querySelector('[data-overlay="help"]');
    await user.click(overlay);
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('traps Tab focus on the single action button inside the help dialog', async () => {
    const user = userEvent.setup();
    mountPlaying();
    await user.click(screen.getByRole('button', { name: 'How to play' }));
    const dialog = screen.getByRole('dialog', { name: 'How to play' });
    const closeButton = within(dialog).getByRole('button', { name: 'Got it' });
    expect(document.activeElement).toBe(closeButton);
    await user.tab();
    expect(document.activeElement).toBe(closeButton);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(closeButton);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });
});

describe('focus trapping and landmark semantics', () => {
  it('cycles Tab and Shift+Tab between the two actions on the start dialog', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 2 });
    mount({ storage, animations: false });
    const play = screen.getByRole('button', { name: 'Continue Level 2' });
    const levelOne = screen.getByRole('button', { name: 'Start from Level 1' });
    expect(document.activeElement).toBe(play);
    await user.tab();
    expect(document.activeElement).toBe(levelOne);
    await user.tab();
    expect(document.activeElement).toBe(play);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(levelOne);
    await user.tab();
    expect(document.activeElement).toBe(play);
  });

  it('traps focus inside the levels dialog and wraps past the Close button', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 3 });
    const { container } = mount({ storage, animations: false });
    await user.click(screen.getByRole('button', { name: 'Continue Level 3' }));
    await user.click(screen.getByRole('button', { name: 'Levels' }));
    const dialog = screen.getByRole('dialog', { name: 'Choose a level' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'levels-title');
    const firstLevel = container.querySelector('[data-level="1"]');
    const close = screen.getByRole('button', { name: 'Close' });
    expect(document.activeElement).toBe(firstLevel);

    await user.tab({ shift: true });
    expect(document.activeElement).toBe(close);
    await user.tab();
    expect(document.activeElement).toBe(firstLevel);
    for (let i = 0; i < 3; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    expect(screen.getByRole('button', { name: 'Close' })).toBe(document.activeElement);
    await user.tab();
    expect(document.activeElement).toBe(firstLevel);
  });

  it('clicking the levels backdrop closes the dialog and restores trigger focus', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    writeStoredProgress(storage, { highestLevel: 2 });
    const { container } = mount({ storage, animations: false });
    await user.click(screen.getByRole('button', { name: 'Continue Level 2' }));
    const trigger = screen.getByRole('button', { name: 'Levels' });
    await user.click(trigger);
    const overlay = container.querySelector('[data-overlay="levels"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay);
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(trigger).toBeEnabled();
  });

  it('exposes labelled landmarks, toolbar shortcuts and visible button names', () => {
    const { container } = mountPlaying();
    expect(screen.getByRole('region', { name: 'Mission status' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Alien field' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Charge the homing beam' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Game tools' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Game menu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'How to play' })).toHaveTextContent('How to play');
    expect(screen.getByRole('button', { name: 'Levels' })).toHaveTextContent('Levels');
    const undo = screen.getByRole('button', { name: 'Undo' });
    const hint = screen.getByRole('button', { name: 'Hint' });
    const restart = screen.getByRole('button', { name: 'Restart' });
    expect(undo).toHaveAttribute('aria-keyshortcuts', 'U');
    expect(hint).toHaveAttribute('aria-keyshortcuts', 'H');
    expect(restart).toHaveAttribute('aria-keyshortcuts', 'R');
    expect(undo).toHaveTextContent('Undo');
    expect(hint).toHaveTextContent('Hint');
    expect(restart).toHaveTextContent('Restart');
    expect(container.querySelector('#game-status')).toBeVisible();
    expect(document.querySelectorAll('[data-overlay]')).toHaveLength(0);
  });
});
