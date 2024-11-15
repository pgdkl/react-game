/**
 * Friendly CSS/SVG alien face.
 *
 * Each of the six species renders with its own vivid body colour, dark
 * outline, accent belly and eye count (1, 2 or 3 eyes) taken from the
 * engine's SPECIES roster. Eyes and antennae make species recognisable
 * without relying on colour alone. All faces are decorative; visible
 * species names and accessible summaries live beside them.
 */

import { getSpecies, speciesStyle } from '../utils/species.js';

/** Eye placements for the three supported eye counts. */
const EYE_LAYOUTS = {
  1: [
    {
      cx: 32,
      cy: 31,
      r: 11.8,
      pupil: { cx: 33.4, cy: 30.4, r: 5.6 },
      shine: { cx: 35.2, cy: 27.8, r: 1.9 },
    },
  ],
  2: [
    {
      cx: 23,
      cy: 31.5,
      r: 7.4,
      pupil: { cx: 24.4, cy: 31.8, r: 3.5 },
      shine: { cx: 25.6, cy: 30, r: 1.3 },
    },
    {
      cx: 41,
      cy: 31.5,
      r: 7.4,
      pupil: { cx: 42.4, cy: 31.8, r: 3.5 },
      shine: { cx: 43.6, cy: 30, r: 1.3 },
    },
  ],
  3: [
    {
      cx: 20.5,
      cy: 32.8,
      r: 5.4,
      pupil: { cx: 21.4, cy: 33.1, r: 2.6 },
      shine: { cx: 22.4, cy: 31.8, r: 0.95 },
    },
    {
      cx: 32,
      cy: 27.6,
      r: 6,
      pupil: { cx: 32.6, cy: 28, r: 2.9 },
      shine: { cx: 33.6, cy: 26.5, r: 1.05 },
    },
    {
      cx: 43.5,
      cy: 32.8,
      r: 5.4,
      pupil: { cx: 44.6, cy: 33.1, r: 2.6 },
      shine: { cx: 45.6, cy: 31.8, r: 0.95 },
    },
  ],
};

/**
 * Renders a decorative alien face for one species.
 *
 * @param {{
 *   species: number | object,
 *   className?: string,
 *   aboard?: boolean,
 *   style?: object
 * }} props Component props. `aboard` switches to a happy open grin.
 */
export function Alien({ species, className, aboard = false, style }) {
  const entry = getSpecies(species);
  const eyeCount = entry.eyes >= 1 && entry.eyes <= 3 ? Math.floor(entry.eyes) : 2;
  const eyes = EYE_LAYOUTS[eyeCount];
  const classes = ['alien', `alien--${entry.id}`];
  if (aboard) {
    classes.push('alien--aboard');
  }
  if (typeof className === 'string' && className.trim().length > 0) {
    classes.push(className);
  }
  return (
    <svg
      className={classes.join(' ')}
      style={speciesStyle(entry, style)}
      viewBox="0 0 64 64"
      data-species-id={entry.id}
      data-eyes={eyeCount}
      aria-hidden="true"
      focusable="false"
    >
      {/* antennae */}
      <path
        d="M26 19c-2.8-4-5.4-6.6-8.2-8.4"
        fill="none"
        stroke="var(--species-dark)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M38 19c2.8-4 5.4-6.6 8.2-8.4"
        fill="none"
        stroke="var(--species-dark)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="17.2" cy="10.2" r="3.3" fill="var(--species-accent)" stroke="var(--species-dark)" strokeWidth="2.2" />
      <circle cx="46.8" cy="10.2" r="3.3" fill="var(--species-accent)" stroke="var(--species-dark)" strokeWidth="2.2" />

      {/* little side arms */}
      <ellipse
        cx="10.5"
        cy="42"
        rx="4.6"
        ry="6.6"
        fill="var(--species-hex)"
        stroke="var(--species-dark)"
        strokeWidth="2.6"
        transform="rotate(18 10.5 42)"
      />
      <ellipse
        cx="53.5"
        cy="42"
        rx="4.6"
        ry="6.6"
        fill="var(--species-hex)"
        stroke="var(--species-dark)"
        strokeWidth="2.6"
        transform="rotate(-18 53.5 42)"
      />

      {/* blob body */}
      <path
        d="M32 14.5c12.4 0 21.5 10.2 21.5 23 0 11.6-8.6 18.5-21.5 18.5S10.5 49.1 10.5 37.5c0-12.8 9.1-23 21.5-23Z"
        fill="var(--species-hex)"
        stroke="var(--species-dark)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <ellipse cx="32" cy="47" rx="12.5" ry="7" fill="var(--species-accent)" opacity="0.36" />
      <circle cx="15.2" cy="41.8" r="2.3" fill="var(--species-accent)" opacity="0.55" />
      <circle cx="48.8" cy="41.8" r="2.3" fill="var(--species-accent)" opacity="0.55" />

      {/* species-specific eye count */}
      {eyes.map((eye) => (
        <g key={`${eye.cx}-${eye.cy}`}>
          <circle cx={eye.cx} cy={eye.cy} r={eye.r} fill="#ffffff" stroke="var(--species-dark)" strokeWidth="2.2" />
          <circle cx={eye.pupil.cx} cy={eye.pupil.cy} r={eye.pupil.r} fill="#0b1026" />
          <circle cx={eye.shine.cx} cy={eye.shine.cy} r={eye.shine.r} fill="#ffffff" />
        </g>
      ))}

      {/* expression */}
      {aboard ? (
        <path
          d="M24.5 44.2c4.4 5.8 10.6 5.8 15 0-4.7 1.6-10.3 1.6-15 0Z"
          fill="#0b1026"
          stroke="var(--species-dark)"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M25 44.5c4.2 4.4 9.8 4.4 14 0"
          fill="none"
          stroke="var(--species-dark)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export default Alien;
