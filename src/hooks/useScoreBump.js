/**
 * Tiny hook that reports when the score has just increased so the HUD can
 * play a bump animation. Timers are always cleared on cleanup and no
 * animation state is produced when animations are disabled.
 */

import { useEffect, useRef, useState } from 'react';

/**
 * Tracks recent score increases.
 *
 * @param {number} score Current score.
 * @param {boolean} animations Whether visual animations are enabled.
 * @param {number} [duration=420] Bump duration in milliseconds.
 * @returns {boolean} True while the bump animation should be shown.
 */
export function useScoreBump(score, animations, duration = 420) {
  const [bumping, setBumping] = useState(false);
  const previousRef = useRef(null);

  useEffect(() => {
    const previous = previousRef.current;
    const current = typeof score === 'number' && Number.isFinite(score) ? score : null;
    previousRef.current = current;
    if (!animations || previous === null || current === null || current <= previous) {
      setBumping(false);
      return undefined;
    }
    setBumping(true);
    const timer = setTimeout(() => setBumping(false), duration);
    return () => clearTimeout(timer);
  }, [score, animations, duration]);

  return animations && bumping;
}

export default useScoreBump;
