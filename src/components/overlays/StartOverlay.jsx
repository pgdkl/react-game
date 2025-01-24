/**
 * Start overlay shown before the player enters the mission view.
 *
 * Introduces the puzzle in three steps, summarises stored progress and
 * offers Play (or Continue Level N when progress has unlocked further
 * missions) plus Start from Level 1 for returning players. It cannot be
 * dismissed with Escape or the backdrop — the player must choose.
 */

import { useGameContext } from '../GameContext.js';
import Modal from '../Modal.jsx';
import { LogoIcon, PlayIcon } from '../icons.jsx';

/**
 * Renders the start dialog.
 *
 * @param {{ progress: object }} props Persisted progress record.
 */
export function StartOverlay({ progress }) {
  const { controller, requestSpeciesFocus } = useGameContext();
  const highestLevel = progress && Number.isFinite(progress.highestLevel) ? progress.highestLevel : 1;
  const bestScore = progress && Number.isFinite(progress.bestScore) ? progress.bestScore : 0;
  const rescued = progress && Number.isFinite(progress.totalAliensRescued) ? progress.totalAliensRescued : 0;
  const playLabel = highestLevel > 1 ? `Continue Level ${highestLevel}` : 'Play';

  const handlePlay = () => {
    if (!controller) {
      return;
    }
    controller.start();
    if (typeof requestSpeciesFocus === 'function') {
      requestSpeciesFocus();
    }
  };

  const handleStartLevelOne = () => {
    if (!controller) {
      return;
    }
    controller.startLevel(1);
    if (typeof requestSpeciesFocus === 'function') {
      requestSpeciesFocus();
    }
  };

  return (
    <Modal
      overlay="start"
      labelledBy="start-title"
      className="modal--start"
      initialFocusSelector='[data-action="play"]'
    >
      <div className="start-hero">
        <span className="start-hero__logo" aria-hidden="true">
          <LogoIcon />
        </span>
        <p className="eyebrow">Cosmic rescue puzzle</p>
        <h2 id="start-title" className="modal__title modal__title--gradient">Aliens Go Home</h2>
        <p className="modal__lede">
          The mothership is stranded across the galaxy and its crew is scattered on strange worlds.
          Charge the homing beam, gather every species and guide them back aboard before the fuel runs dry.
        </p>
      </div>

      <ol className="howto" aria-label="How to play in three steps">
        <li className="howto__step">
          <span className="howto__num" aria-hidden="true">1</span>
          <div>
            <p className="howto__title">Charge the homing beam</p>
            <p className="howto__text">
              Pick a species touching your rescued territory. Every connected alien of that colour beams aboard.
            </p>
          </div>
        </li>
        <li className="howto__step">
          <span className="howto__num" aria-hidden="true">2</span>
          <div>
            <p className="howto__title">Chain swarm streaks</p>
            <p className="howto__text">
              Rescue 2 or more aliens in one move to raise your score multiplier, up to ×5 on consecutive swarms.
            </p>
          </div>
        </li>
        <li className="howto__step">
          <span className="howto__num" aria-hidden="true">3</span>
          <div>
            <p className="howto__title">Make it home before empty</p>
            <p className="howto__text">
              Each charge burns 1 fuel. Bring everyone aboard for a fuel bonus and up to 3 stars.
            </p>
          </div>
        </li>
      </ol>

      <div className="stat-grid stat-grid--start" aria-label="Saved progress">
        <div className="stat-card">
          <span className="stat-card__label">Best score</span>
          <span className="stat-card__value" data-stat="start-best">{bestScore}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Highest level</span>
          <span className="stat-card__value" data-stat="start-highest">{highestLevel}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Aliens rescued</span>
          <span className="stat-card__value" data-stat="start-rescued">{rescued}</span>
        </div>
      </div>

      <div className="modal__actions">
        <button type="button" className="btn btn--primary" data-action="play" onClick={handlePlay}>
          <PlayIcon />
          <span>{playLabel}</span>
        </button>
        {highestLevel > 1 ? (
          <button
            type="button"
            className="btn btn--ghost"
            data-action="start-level-1"
            onClick={handleStartLevelOne}
          >
            Start from Level 1
          </button>
        ) : null}
      </div>
      <p className="modal__footnote">
        Progress saves automatically in this browser. Keys: 1–6 charge, U undo, H hint, R restart.
      </p>
    </Modal>
  );
}

export default StartOverlay;
