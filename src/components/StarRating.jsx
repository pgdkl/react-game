/**
 * Three-star rating display with an accessible label and per-star
 * `data-filled` hooks for level selectors and the win overlay.
 */

import { normalizeStars, starsLabel } from '../utils/format.js';
import { StarIcon } from './icons.jsx';

/**
 * Renders three stars, filling as many as earned.
 *
 * @param {{
 *   stars: number,
 *   className?: string,
 *   label?: string
 * }} props Star value, container class and optional aria-label override.
 */
export function StarRating({ stars, className = 'star-rating', label }) {
  const value = normalizeStars(stars);
  const classes = typeof className === 'string' && className.trim().length > 0
    ? className.trim()
    : 'star-rating';

  return (
    <span className={classes} role="img" aria-label={label || starsLabel(value)}>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="star"
          data-filled={index < value ? 'true' : 'false'}
          aria-hidden="true"
        >
          <StarIcon />
        </span>
      ))}
    </span>
  );
}

export default StarRating;
