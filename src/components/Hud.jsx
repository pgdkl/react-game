/**
 * Mission status HUD strip.
 *
 * Shows the mission number and name, remaining fuel, rescued alien
 * count with an accessible progress bar, the current score with the best
 * score and the active swarm streak multiplier.
 */

import { useScoreBump } from '../hooks/useScoreBump.js';
import { formatMultiplier, progressPercent } from '../utils/format.js';

/**
 * Renders the HUD from plain engine and progress data.
 *
 * @param {{
 *   game: object,
 *   progress: object,
 *   animations?: boolean
 * }} props Engine state, persisted progress and animation flag.
 */
export function Hud({ game, progress, animations = false }) {
  const percent = progressPercent(game.capturedCount, game.totalAliens);
  const lowFuel = game.movesLeft <= 3;
  const bumping = useScoreBump(game.score, Boolean(animations));

  return (
    <section className="hud" aria-label="Mission status">
      <article className="hud-card hud-card--level">
        <p className="hud-card__label">Mission</p>
        <p className="hud-card__headline">
          <span className="hud-card__level-chip">
            Level <span data-hud="level">{game.level}</span>
          </span>
          <span className="hud-card__name" data-hud="level-name" title={game.levelName}>
            {game.levelName}
          </span>
        </p>
        {game.tagline ? (
          <p className="hud-card__tagline" data-hud="tagline" title={game.tagline}>
            {game.tagline}
          </p>
        ) : (
          <p className="hud-card__tagline">Every alien deserves a ride home.</p>
        )}
      </article>

      <article className={`hud-card hud-card--fuel${lowFuel ? ' hud-card--low' : ''}`}>
        <p className="hud-card__label">Fuel left</p>
        <p className="hud-card__value">
          <span
            className="hud-card__number"
            data-hud="moves"
            data-low={lowFuel ? 'true' : undefined}
          >
            {game.movesLeft}
          </span>
          <span className="hud-card__unit">/ {game.moves}</span>
        </p>
        <p className="hud-card__meta">
          {lowFuel ? 'Low fuel — make every charge count.' : 'Each charge costs 1 fuel.'}
        </p>
      </article>

      <article className="hud-card hud-card--rescued">
        <p className="hud-card__label">Rescued</p>
        <p className="hud-card__value">
          <span className="hud-card__number" data-hud="captured">
            {game.capturedCount}
          </span>
          <span className="hud-card__unit">
            / <span data-hud="total">{game.totalAliens}</span>
          </span>
        </p>
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={game.totalAliens}
          aria-valuenow={game.capturedCount}
          aria-label="Aliens rescued"
        >
          <div
            className="progress__fill"
            data-hud="progress-fill"
            style={{ width: `${percent}%` }}
          />
        </div>
      </article>

      <article className="hud-card hud-card--score">
        <p className="hud-card__label">Score</p>
        <p className="hud-card__value">
          <span
            className={`hud-card__number${bumping ? ' is-bumping' : ''}`}
            data-hud="score"
          >
            {game.score}
          </span>
          <span className="hud-card__unit">pts</span>
        </p>
        <p className="hud-card__meta">
          Best <span className="hud-card__best" data-hud="best">{progress.bestScore}</span>
        </p>
      </article>

      <article
        className="hud-card hud-card--streak"
        data-active={game.streak > 0 ? 'true' : undefined}
      >
        <p className="hud-card__label">Swarm streak</p>
        <p className="hud-card__value">
          <span className="hud-card__number" data-hud="streak">
            {formatMultiplier(game.streak)}
          </span>
        </p>
        <p className="hud-card__meta">
          {game.streak > 0
            ? `${game.streak} swarm${game.streak === 1 ? '' : 's'} in a row — keep it going!`
            : 'Rescue 2+ in a move to multiply points.'}
        </p>
      </article>
    </section>
  );
}

export default Hud;
