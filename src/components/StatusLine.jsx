/**
 * Persistent, visible live region that narrates every move outcome,
 * hint, undo and lock message for screen-reader users.
 */

import { DEFAULT_STATUS_MESSAGE } from '../utils/format.js';
import { SatelliteIcon } from './icons.jsx';

/**
 * Renders the mission status ticker.
 *
 * @param {{ announcement?: string }} props Latest announcement text.
 */
export function StatusLine({ announcement = '' }) {
  const text = typeof announcement === 'string' && announcement.trim().length > 0
    ? announcement
    : DEFAULT_STATUS_MESSAGE;

  return (
    <div className="status-panel">
      <span className="status-panel__icon" aria-hidden="true">
        <SatelliteIcon />
      </span>
      <p
        id="game-status"
        className="status-line"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {text}
      </p>
    </div>
  );
}

export default StatusLine;
