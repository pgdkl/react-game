/**
 * Victory overlay shown when every alien is aboard.
 *
 * Presents the star rating, final score breakdown, focus on Next Level
 * and the Next Level / Replay Level choices. Escape and backdrop clicks
 * never dismiss this dialog; the player picks an action.
 */

import { getStars } from '../../game/index.js';
import { useGameContext } from '../GameContext.js';
import Modal from '../Modal.jsx';
import StarRating from '../StarRating.jsx';
import { ArrowRightIcon, CheckIcon, RestartIcon } from '../icons.jsx';

/**
 * Renders the win dialog.
 *
 * @param {{ game: object, progress: object }} props Engine state and progress record.
 */
export function WinOverlay({ game, progress }) {
  const { controller, requestSpeciesFocus } = useGameContext();
  const stars = getStars(game);
  const best = progress && Number.isFinite(progress.bestScore) ? progress.bestScore : 0;

  const focusSpecies = () => {
    if (typeof requestSpeciesFocus === 'function') {
      requestSpeciesFocus();
    }
  };

  const handleNextLevel = () => {
    if (!controller) {
      return;
    }
    controller.nextLevel();
    focusSpecies();
  };

  const handleReplay = () => {
    if (!controller) {
      return;
    }
    controller.restartLevel();
    focusSpecies();
  };

  return (
    <Modal
      overlay="win"
      labelledBy="win-title"
      className="modal--win"
      initialFocusSelector='[data-action="next-level"]'
    >
      <div className="result">
        <span className="result__crest result__crest--win" aria-hidden="true">
          <CheckIcon />
        </span>
        <p className="eyebrow">Mission complete · Level {game.level}</p>
        <h2 id="win-title" className="modal__title modal__title--gradient">All aliens home!</h2>
        <p className="modal__lede modal__lede--muted">
          <strong>{game.levelName}</strong> is cleared. The whole crew is safely aboard the mothership.
        </p>

        <StarRating stars={stars} />

        <dl className="stat-grid stat-grid--win" aria-label="Mission results">
          <div className="stat-card stat-card--gold">
            <dt>Score</dt>
            <dd data-stat="win-score">{game.score}</dd>
          </div>
          <div className="stat-card">
            <dt>Fuel bonus</dt>
            <dd data-stat="win-bonus">{game.winningBonus}</dd>
          </div>
          <div className="stat-card">
            <dt>Best score</dt>
            <dd data-stat="win-best">{best}</dd>
          </div>
          <div className="stat-card">
            <dt>Aliens rescued</dt>
            <dd data-stat="win-captured">{`${game.capturedCount}/${game.totalAliens}`}</dd>
          </div>
        </dl>

        <p className="result__note">
          Next stop: Level {game.level + 1}. Replay this mission to chase a higher score.
        </p>

        <div className="modal__actions">
          <button
            type="button"
            className="btn btn--primary"
            data-action="next-level"
            onClick={handleNextLevel}
          >
            <span>Next Level</span>
            <ArrowRightIcon />
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            data-action="replay-level"
            onClick={handleReplay}
          >
            <RestartIcon />
            <span>Replay Level</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default WinOverlay;
