/**
 * Renders the single active overlay (if any) at the end of the app tree.
 *
 * Only one dialog ever exists in the DOM at a time, matching the overlay
 * priority computed by `computeOverlay`: start, help, levels, win, lose.
 */

import HelpOverlay from './overlays/HelpOverlay.jsx';
import LevelsOverlay from './overlays/LevelsOverlay.jsx';
import LoseOverlay from './overlays/LoseOverlay.jsx';
import StartOverlay from './overlays/StartOverlay.jsx';
import WinOverlay from './overlays/WinOverlay.jsx';

/**
 * Switches on the active overlay id.
 *
 * @param {{
 *   overlay: string | null,
 *   game: object,
 *   progress: object
 * }} props Active overlay id, engine state and progress record.
 */
export function Overlays({ overlay, game, progress }) {
  if (!overlay) {
    return null;
  }
  switch (overlay) {
    case 'start':
      return <StartOverlay progress={progress} />;
    case 'help':
      return <HelpOverlay />;
    case 'levels':
      return <LevelsOverlay progress={progress} game={game} />;
    case 'win':
      return <WinOverlay game={game} progress={progress} />;
    case 'lose':
      return <LoseOverlay game={game} progress={progress} />;
    default:
      return null;
  }
}

export default Overlays;
