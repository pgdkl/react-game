/**
 * Mission toolbar with Undo, Hint and Restart controls.
 *
 * Buttons are real `<button type="button">` elements with visible
 * labels, decorative inline SVG icons and `aria-keyshortcuts` metadata.
 * They lock whenever an overlay is open, the mission has finished or it
 * has not started yet.
 */

import { useGameContext } from './GameContext.js';
import { HintIcon, RestartIcon, UndoIcon } from './icons.jsx';

/**
 * Renders the toolbar.
 *
 * @param {{
 *   game: object,
 *   overlay: string | null,
 *   started: boolean,
 *   hint?: object | null
 * }} props Engine state and interface flags.
 */
export function Toolbar({ game, overlay = null, started = false, hint = null }) {
  const { controller, requestSpeciesFocus } = useGameContext();
  const open = started && overlay === null && game.status === 'playing';
  const canUndo = open && Array.isArray(game.history) && game.history.length > 0;
  const canHint = open;
  const canRestart = open;

  const handleUndo = () => {
    if (controller) {
      controller.undo();
    }
  };

  const handleHint = () => {
    if (controller) {
      controller.showHint();
    }
  };

  const handleRestart = () => {
    if (!controller) {
      return;
    }
    controller.restartLevel();
    if (typeof requestSpeciesFocus === 'function') {
      requestSpeciesFocus();
    }
  };

  return (
    <section className="toolbar" aria-label="Game tools">
      <button
        type="button"
        className="tool-button"
        data-action="undo"
        onClick={handleUndo}
        disabled={!canUndo}
        aria-keyshortcuts="U"
        title="Undo last move (U)"
      >
        <UndoIcon />
        <span>Undo</span>
      </button>
      <button
        type="button"
        className={`tool-button${hint ? ' is-active' : ''}`}
        data-action="hint"
        onClick={handleHint}
        disabled={!canHint}
        aria-keyshortcuts="H"
        title="Show a hint (H)"
      >
        <HintIcon />
        <span>Hint</span>
      </button>
      <button
        type="button"
        className="tool-button"
        data-action="restart"
        onClick={handleRestart}
        disabled={!canRestart}
        aria-keyshortcuts="R"
        title="Restart this level (R)"
      >
        <RestartIcon />
        <span>Restart</span>
      </button>
    </section>
  );
}

export default Toolbar;
