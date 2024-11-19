/**
 * React context that exposes the app controller and the focus helper to
 * deeply nested components without prop drilling.
 */

import { createContext, useContext } from 'react';

/** Default context used when a component renders outside the app shell. */
export const GameContext = createContext({
  controller: null,
  requestSpeciesFocus: null,
});

/**
 * Reads the controller context.
 *
 * @returns {{ controller: object | null, requestSpeciesFocus: Function | null }} Context value.
 */
export function useGameContext() {
  const value = useContext(GameContext);
  return value && typeof value === 'object'
    ? value
    : { controller: null, requestSpeciesFocus: null };
}

export default GameContext;
