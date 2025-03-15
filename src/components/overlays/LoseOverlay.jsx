/**
 * Defeat overlay shown when fuel runs out with aliens still stranded.
 *
 * Summarises rescued count, score and best score and offers Try Again
 * (restart the same level) or Start from Level 1. The secondary action
 * uses `data-action="lose-start-level-1"` so it never collides with the
 * start overlay's `start-level-1` button. Focus starts on Try Again and
 * Escape/backdrop clicks do not dismiss the dialog.
 */

import { useGameContext } from '../GameContext.js';
import Modal from '../Modal.jsx';
import { BoltIcon, RestartIcon } from '../icons.jsx';

/**
 * Renders the lose dialog.
 *
 * @param {{ game: object, progress: object }} props Engine state and progress record.
 */
export function LoseOverlay({ game, progress }) {
  const { controller, requestSpeciesFocus } = useGameContext();
  const stranded = Math.max(0, game.totalAliens - game.capturedCount);
  const best = progress && Number.isFinite(progress.bestScore) ? progress.bestScore : 0;
  const strandedCopy = stranded === 1 ? '1 alien is' : `${stranded} aliens are`;

  const focusSpecies = () => {
    if (typeof requestSpeciesFocus === 'function') {
      requestSpeciesFocus();
    }
  };

  const handleTryAgain = () => {
    if (!controller) {
      return;
    }
    controller.restartLevel();
    focusSpecies();
  };

  const handleStartLevelOne = () => {
    if (!controller) {
      return;
    }
    controller.startLevel(1);
    focusSpecies();
  };

  return (
    <Modal
      overlay="lose"
      labelledBy="lose-title"
      className="modal--lose"
      initialFocusSelector='[data-action="try-again"]'
    >
      <div className="result">
        <span className="result__crest result__crest--lose" aria-hidden="true">
          <BoltIcon />
        </span>
        <p className="eyebrow">Mission incomplete · Level {game.level}</p>
        <h2 id="lose-title" className="modal__title">Out of fuel!</h2>
        <p className="modal__lede modal__lede--muted">
          The tank is empty and <strong>{strandedCopy} still stranded</strong> on {game.levelName}.
          Recharge and plan a tighter route home.
        </p>

        <dl className="stat-grid stat-grid--lose" aria-label="Mission summary">
          <div className="stat-card">
            <dt>Aliens rescued</dt>
            <dd data-stat="lose-captured">{`${game.capturedCount} of ${game.totalAliens}`}</dd>
          </div>
          <div className="stat-card">
            <dt>Score</dt>
            <dd data-stat="lose-score">{game.score}</dd>
          </div>
          <div className="stat-card">
            <dt>Best score</dt>
            <dd data-stat="lose-best">{best}</dd>
          </div>
        </dl>

        <p className="result__note">
          Tip: rescue 2 or more aliens in one move to boost your swarm multiplier.
        </p>

        <div className="modal__actions">
          <button
            type="button"
            className="btn btn--primary"
            data-action="try-again"
            onClick={handleTryAgain}
          >
            <RestartIcon />
            <span>Try Again</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            data-action="lose-start-level-1"
            onClick={handleStartLevelOne}
          >
            Start from Level 1
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default LoseOverlay;
