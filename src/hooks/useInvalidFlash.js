/**
 * Invalid-move flash hook shared by the board frame and species palette.
 *
 * Each new invalid flash nonce briefly marks the bound element with an
 * error state (for CSS tinting) and replays a Web Animations shake when
 * available. All timers are cleared on cleanup, animations disabled turn
 * the effect off and reduced-motion users skip the shake.
 */

import { useEffect, useRef, useState } from 'react';

/** Horizontal shake keyframes for rejected moves. */
const SHAKE_KEYFRAMES = [
  { transform: 'translate3d(0, 0, 0)' },
  { transform: 'translate3d(-5px, 0, 0)' },
  { transform: 'translate3d(5px, 0, 0)' },
  { transform: 'translate3d(-3px, 0, 0)' },
  { transform: 'translate3d(3px, 0, 0)' },
  { transform: 'translate3d(0, 0, 0)' },
];

/**
 * Checks the user's reduced-motion preference safely.
 *
 * @returns {boolean} True when reduced motion is requested.
 */
function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

/**
 * Reacts to invalid flash events with a transient error state and shake.
 *
 * @param {{ kind?: string, nonce?: number } | null | undefined} flash Latest flash descriptor.
 * @param {boolean} animations Whether animations are enabled.
 * @param {number} [duration=420] Error state duration in milliseconds.
 * @returns {{ ref: { current: HTMLElement | null }, invalid: boolean }} Ref and active flag.
 */
export function useInvalidFlash(flash, animations, duration = 420) {
  const [invalid, setInvalid] = useState(false);
  const lastNonceRef = useRef(null);
  const ref = useRef(null);
  const nonce = flash && flash.kind === 'invalid' ? flash.nonce : null;
  const active = Boolean(animations && nonce !== null && nonce !== undefined);

  useEffect(() => {
    if (!active) {
      lastNonceRef.current = nonce ?? null;
      setInvalid(false);
      return undefined;
    }
    if (lastNonceRef.current === nonce) {
      return undefined;
    }
    lastNonceRef.current = nonce;
    setInvalid(true);
    const node = ref.current;
    if (node && typeof node.animate === 'function' && !prefersReducedMotion()) {
      try {
        node.animate(SHAKE_KEYFRAMES, { duration: 380, easing: 'ease-in-out' });
      } catch {
        // Web Animations is best-effort; CSS classes still convey the flash.
      }
    }
    const timer = setTimeout(() => setInvalid(false), duration);
    return () => clearTimeout(timer);
  }, [active, nonce, animations, duration]);

  return { ref, invalid };
}

export default useInvalidFlash;
