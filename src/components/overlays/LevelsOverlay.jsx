/**
 * Level chooser dialog.
 *
 * Lists every unlocked mission from 1 through progress.highestLevel
 * (capped at 60 rendered entries), showing mission names, saved star
 * ratings and an aria-current marker on the mission currently loaded.
 * Choosing a level starts it immediately and closes the dialog; Escape,
 * backdrop click or Close dismisses it and restores trigger focus.
 */

import { useMemo } from 'react';
import { getLevelConfig } from '../../game/index.js';
import { normalizeStars } from '../../utils/format.js';
import { useGameContext } from '../GameContext.js';
import Modal from '../Modal.jsx';
import StarRating from '../StarRating.jsx';

/** Upper bound on rendered level buttons in the chooser. */
export const MAX_VISIBLE_LEVELS = 60;

/**
 * Builds display entries for every unlocked level.
 *
 * @param {unknown} highestLevel Highest unlocked level from progress.
 * @param {Record<string, number>} [starsByLevel] Saved star map.
 * @returns {Array<{ level: number, name: string, par: number, procedural: boolean, stars: number }>} Level entries.
 */
export function buildLevelEntries(highestLevel, starsByLevel = {}) {
  const unlocked = typeof highestLevel === 'number' && Number.isFinite(highestLevel)
    ? Math.floor(highestLevel)
    : 1;
  const count = Math.max(1, Math.min(MAX_VISIBLE_LEVELS, unlocked));
  const map = starsByLevel && typeof starsByLevel === 'object' ? starsByLevel : {};
  const entries = [];
  for (let level = 1; level <= count; level += 1) {
    const config = getLevelConfig(level);
    entries.push({
      level,
      name: config.name,
      par: config.par,
      procedural: Boolean(config.procedural),
      stars: normalizeStars(map[String(level)] || 0),
    });
  }
  return entries;
}

/**
 * Renders the level chooser.
 *
 * @param {{ progress: object, game: object }} props Persisted progress and engine state.
 */
export function LevelsOverlay({ progress, game }) {
  const { controller, requestSpeciesFocus } = useGameContext();
  const unlocked = progress && typeof progress.highestLevel === 'number' && Number.isFinite(progress.highestLevel)
    ? Math.max(1, Math.floor(progress.highestLevel))
    : 1;
  const starsByLevel = progress ? progress.starsByLevel : {};
  const entries = useMemo(
    () => buildLevelEntries(unlocked, starsByLevel),
    [unlocked, starsByLevel],
  );

  const close = () => {
    if (controller) {
      controller.closeOverlay();
    }
  };

  const handleSelect = (level) => {
    if (!controller) {
      return;
    }
    controller.startLevel(level);
    if (typeof requestSpeciesFocus === 'function') {
      requestSpeciesFocus();
    }
  };

  return (
    <Modal
      overlay="levels"
      labelledBy="levels-title"
      className="modal--levels"
      initialFocusSelector="[data-level]"
      restoreFocus
      closeOnBackdrop
      onBackdropClose={close}
    >
      <div className="modal__header">
        <p className="eyebrow">Mission select</p>
        <h2 id="levels-title" className="modal__title">Choose a level</h2>
        <p className="modal__lede modal__lede--muted">
          Pick any unlocked mission. Earn stars by finishing with fuel to spare.
        </p>
      </div>

      <ul className="levels-grid" aria-label="Unlocked levels">
        {entries.map((entry) => {
          const current = Boolean(game) && entry.level === game.level;
          const meta = current
            ? 'Current mission'
            : entry.procedural
              ? 'Endless expedition'
              : `Par ${entry.par} moves`;
          return (
            <li key={entry.level}>
              <button
                type="button"
                className="level-button"
                data-level={entry.level}
                aria-current={current ? 'true' : undefined}
                onClick={() => handleSelect(entry.level)}
              >
                <span className="level-button__num" aria-hidden="true">{entry.level}</span>
                <span className="level-button__body">
                  <span className="level-button__name">{entry.name}</span>
                  <span className="level-button__meta">{meta}</span>
                </span>
                <StarRating
                  stars={entry.stars}
                  className="level-stars"
                  label={`${normalizeStars(entry.stars)} of 3 stars`}
                />
              </button>
            </li>
          );
        })}
      </ul>

      {unlocked > MAX_VISIBLE_LEVELS ? (
        <p className="levels-note">
          Showing levels 1–{MAX_VISIBLE_LEVELS} of {unlocked} unlocked. Use Continue on the start screen
          to jump to your latest mission.
        </p>
      ) : null}

      <div className="modal__actions modal__actions--end">
        <button type="button" className="btn btn--ghost" data-action="close-levels" onClick={close}>
          Close
        </button>
      </div>
    </Modal>
  );
}

export default LevelsOverlay;
