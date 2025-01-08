/**
 * Brand header with the inline SVG logo, title, tagline and dialog
 * triggers for How to play and Levels.
 *
 * Both menu buttons are always rendered and become active only during
 * normal play with no overlay open, so dialogs can never stack on the
 * start, win or lose screens.
 */

import { rememberFocusTarget } from '../utils/focus.js';
import { useGameContext } from './GameContext.js';
import { HelpIcon, LevelsIcon, LogoIcon } from './icons.jsx';

/**
 * Renders the site header.
 *
 * @param {{
 *   started: boolean,
 *   status: string | null,
 *   overlay: string | null
 * }} props Interface context used to enable the menu buttons.
 */
export function Header({ started, status, overlay }) {
  const { controller } = useGameContext();
  const menuEnabled = Boolean(controller) && Boolean(started) && status === 'playing' && overlay === null;

  const handleHelp = (event) => {
    rememberFocusTarget(event.currentTarget);
    if (controller) {
      controller.openHelp();
    }
  };

  const handleLevels = (event) => {
    rememberFocusTarget(event.currentTarget);
    if (controller) {
      controller.openLevels();
    }
  };

  return (
    <header className="site-header">
      <div className="brand">
        <span className="brand__logo" aria-hidden="true">
          <LogoIcon />
        </span>
        <div className="brand__text">
          <h1 className="brand__title">Aliens Go Home</h1>
          <p className="brand__tagline">Charge the homing beam. Bring every stranded alien aboard.</p>
        </div>
      </div>
      <nav className="site-header__actions" aria-label="Game menu">
        <button
          type="button"
          className="pill-button"
          data-action="help"
          onClick={handleHelp}
          disabled={!menuEnabled}
          aria-haspopup="dialog"
          title="How to play"
        >
          <HelpIcon />
          <span>How to play</span>
        </button>
        <button
          type="button"
          className="pill-button"
          data-action="levels"
          onClick={handleLevels}
          disabled={!menuEnabled}
          aria-haspopup="dialog"
          title="Choose a level"
        >
          <LevelsIcon />
          <span>Levels</span>
        </button>
      </nav>
    </header>
  );
}

export default Header;
