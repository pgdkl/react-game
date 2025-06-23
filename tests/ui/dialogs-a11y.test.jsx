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
