/**
 * Root React component for Aliens Go Home.
 *
 * Composes the header, HUD strip, board, species palette, toolbar, live
 * status ticker, footer and the single active overlay. The controller is
 * received as a prop from `startGame` and shared with descendants through
 * `GameContext`, together with a focus requester used after game-state
 * changing actions (Play, Next Level, Replay, Try Again, Restart).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useGameShortcuts } from '../hooks/useGameShortcuts.js';
import {
  selectAnnouncement,
  selectFlash,
  selectGame,
  selectHint,
  selectOverlay,
  selectProgress,
  selectStarted,
} from '../store/selectors.js';
import { focusFirstEnabledSpecies } from '../utils/focus.js';
import Board from './Board.jsx';
import Footer from './Footer.jsx';
import { GameContext } from './GameContext.js';
import Header from './Header.jsx';
import Hud from './Hud.jsx';
import Overlays from './Overlays.jsx';
import SpeciesPalette from './SpeciesPalette.jsx';
import StatusLine from './StatusLine.jsx';
import Toolbar from './Toolbar.jsx';

/**
 * Renders the complete game interface.
 *
 * @param {{
 *   controller: object,
 *   animations?: boolean
 * }} props App controller and animation flag.
 */
export function App({ controller, animations = true }) {
  const game = useSelector(selectGame);
  const progress = useSelector(selectProgress);
  const overlay = useSelector(selectOverlay);
  const started = useSelector(selectStarted);
  const hint = useSelector(selectHint);
  const flash = useSelector(selectFlash);
  const announcement = useSelector(selectAnnouncement);
  const [focusTick, setFocusTick] = useState(0);

  const requestSpeciesFocus = useCallback(() => {
    setFocusTick((value) => value + 1);
  }, []);

  useEffect(() => {
    if (focusTick <= 0) {
      return;
    }
    focusFirstEnabledSpecies();
  }, [focusTick]);

  const previousOverlayRef = useRef(overlay);
  useEffect(() => {
    const previous = previousOverlayRef.current;
    previousOverlayRef.current = overlay;
    if (previous !== null && previous !== overlay && overlay === null) {
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      const usable = Boolean(active)
        && active !== document.body
        && active.isConnected !== false
        && active.disabled !== true;
      if (!usable) {
        focusFirstEnabledSpecies();
      }
    }
  }, [overlay]);

  useGameShortcuts(controller, {
    overlay,
    started,
    status: game ? game.status : null,
    speciesCount: game ? game.speciesCount : 0,
    onRestart: requestSpeciesFocus,
  });

  const contextValue = useMemo(
    () => ({ controller, requestSpeciesFocus }),
    [controller, requestSpeciesFocus],
  );

  if (!game) {
    return null;
  }

  return (
    <GameContext.Provider value={contextValue}>
      <div className="app" data-animations={animations ? 'on' : 'off'}>
        <div className="starfield" aria-hidden="true">
          <div className="starfield__layer starfield__layer--far" />
          <div className="starfield__layer starfield__layer--near" />
          <div className="starfield__orb starfield__orb--violet" />
          <div className="starfield__orb starfield__orb--cyan" />
          <div className="starfield__orb starfield__orb--magenta" />
        </div>
        <Header started={started} status={game.status} overlay={overlay} />
        <main className="game-shell">
          <Hud game={game} progress={progress} animations={animations} />
          <div className="game-layout">
            <Board game={game} flash={flash} animations={animations} />
            <div className="side-panel">
              <SpeciesPalette
                game={game}
                overlay={overlay}
                started={started}
                hint={hint}
                flash={flash}
                animations={animations}
              />
              <Toolbar game={game} overlay={overlay} started={started} hint={hint} />
              <StatusLine announcement={announcement} />
            </div>
          </div>
        </main>
        <Footer />
        <Overlays overlay={overlay} game={game} progress={progress} />
      </div>
    </GameContext.Provider>
  );
}

export default App;
