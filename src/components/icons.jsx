/**
 * Inline SVG icon set for Aliens Go Home.
 *
 * Every icon is decorative (`aria-hidden="true"`, `focusable="false"`)
 * and inherits sizing from its surrounding button or call site. The
 * artwork uses plain SVG shapes with palette colours, so the app needs
 * no icon library or external assets.
 */

/**
 * Friendly alien in a flying saucer used as the brand mark.
 *
 * @param {{ className?: string }} props Component props.
 */
export function LogoIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      {/* tractor beam glow */}
      <path d="M23 44h18l8 16H15l8-16Z" fill="#4cd8ff" opacity="0.3" />
      {/* dome */}
      <path
        d="M16 35c0-9.4 7.2-16 16-16s16 6.6 16 16H16Z"
        fill="#9be9ff"
        fillOpacity="0.28"
        stroke="#eaf9ff"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* alien pilot */}
      <path
        d="M32 22c5 0 8.4 4.2 8.4 9.2 0 2.4-1.3 4.2-3.2 4.2h-10.4c-1.9 0-3.2-1.8-3.2-4.2 0-5 3.4-9.2 8.4-9.2Z"
        fill="#7ef29d"
        stroke="#17683a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M28.4 20.2 26.6 16" stroke="#17683a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M35.6 20.2 37.4 16" stroke="#17683a" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="26.6" cy="15.2" r="1.7" fill="#ffd166" />
      <circle cx="37.4" cy="15.2" r="1.7" fill="#ffd166" />
      <circle cx="29" cy="29.4" r="1.9" fill="#060a1c" />
      <circle cx="35" cy="29.4" r="1.9" fill="#060a1c" />
      <circle cx="29.6" cy="28.7" r="0.6" fill="#ffffff" />
      <circle cx="35.6" cy="28.7" r="0.6" fill="#ffffff" />
      <path d="M30 33c1.2 1 2.8 1 4 0" stroke="#17683a" strokeWidth="1.4" strokeLinecap="round" />
      {/* saucer hull */}
      <ellipse cx="32" cy="40" rx="26" ry="8.5" fill="#7c5cff" stroke="#d6ccff" strokeWidth="2" />
      <ellipse cx="32" cy="38.4" rx="19" ry="4.2" fill="#b790ff" opacity="0.55" />
      <circle cx="12.5" cy="40.5" r="1.9" fill="#ffd166" />
      <circle cx="23" cy="44.2" r="1.7" fill="#7ef29d" />
      <circle cx="41" cy="44.2" r="1.7" fill="#ff7c95" />
      <circle cx="51.5" cy="40.5" r="1.9" fill="#4cd8ff" />
      {/* sparkles */}
      <path d="M9 19.5 10.2 22l2.5 1.2-2.5 1.2L9 26.9l-1.2-2.5L5.3 23.2 7.8 22 9 19.5Z" fill="#ffd166" />
      <path d="M54 24.5 54.8 26.4l1.9.8-1.9.8L54 29.9l-.8-1.9-1.9-.8 1.9-.8.8-1.9Z" fill="#9be9ff" />
      <circle cx="55" cy="10" r="1.5" fill="#ffffff" opacity="0.85" />
      <circle cx="8" cy="36" r="1.2" fill="#ffffff" opacity="0.7" />
      <circle cx="50" cy="56" r="1.3" fill="#ffd166" opacity="0.85" />
    </svg>
  );
}

/**
 * Question-mark badge used by the How to play button.
 *
 * @param {{ className?: string }} props Component props.
 */
export function HelpIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M9.4 9.3a2.7 2.7 0 1 1 4.1 2.3c-.9.6-1.5 1.1-1.5 2.2" />
      <circle cx="12" cy="17" r="1.05" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Four-tile grid used by the Levels button.
 *
 * @param {{ className?: string }} props Component props.
 */
export function LevelsIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
    >
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
    </svg>
  );
}

export { LogoIcon as Logo };

/**
 * Curved back arrow used by the Undo tool.
 *
 * @param {{ className?: string }} props Component props.
 */
export function UndoIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8.5 14.5 4 10l4.5-4.5" />
      <path d="M4 10h9.5a6 6 0 0 1 6 6v2" />
    </svg>
  );
}

/**
 * Four-point sparkle used by the Hint tool.
 *
 * @param {{ className?: string }} props Component props.
 */
export function HintIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    >
      <path d="M11 3.5 13 8.8l5.3 2-5.3 2-2 5.3-2-5.3-5.3-2 5.3-2 2-5.3Z" />
      <path d="M18.5 15.5 19.5 18l2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z" />
    </svg>
  );
}

/**
 * Circular arrow used by the Restart and Try Again buttons.
 *
 * @param {{ className?: string }} props Component props.
 */
export function RestartIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 11.5a8 8 0 1 0-2.35 5.65" />
      <path d="M20 4.5v7h-7" />
    </svg>
  );
}

/**
 * Solid play triangle for primary start buttons.
 *
 * @param {{ className?: string }} props Component props.
 */
export function PlayIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
    >
      <path d="M8 5.4c0-.8.9-1.3 1.6-.9l10 6.6c.6.4.6 1.4 0 1.8l-10 6.6c-.7.4-1.6-.1-1.6-.9V5.4Z" />
    </svg>
  );
}

/**
 * Right arrow for advancing to the next level.
 *
 * @param {{ className?: string }} props Component props.
 */
export function ArrowRightIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.5 12h14" />
      <path d="m12.5 6 6 6-6 6" />
    </svg>
  );
}

/**
 * Lightning bolt representing fuel for the out-of-fuel crest.
 *
 * @param {{ className?: string }} props Component props.
 */
export function BoltIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
    >
      <path d="M13.2 2.2 4.8 13.4c-.3.4 0 1 .5 1h4.9l-1 7c-.1.6.7.9 1.1.4l8.9-11.6c.3-.4 0-1-.5-1h-5.2l.8-6.1c.1-.6-.7-.9-1.1-.4Z" />
    </svg>
  );
}

/**
 * Check mark used on docked cell badges and the win crest.
 *
 * @param {{ className?: string }} props Component props.
 */
export function CheckIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 12.6 4.6 4.6L19 6.8" />
    </svg>
  );
}

/**
 * Rounded five-point star for ratings and level selectors.
 *
 * @param {{ className?: string }} props Component props.
 */
export function StarIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinejoin="round"
    >
      <path d="M12 2.8 14.75 8.38l6.16.9-4.46 4.34 1.05 6.13L12 16.85l-5.5 2.9 1.05-6.13L3.09 9.28l6.16-.9L12 2.8Z" />
    </svg>
  );
}

/**
 * Little orbiting satellite for the live status ticker.
 *
 * @param {{ className?: string }} props Component props.
 */
export function SatelliteIcon({ className }) {
  return (
    <svg
      className={className || 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="3.1" fill="currentColor" stroke="none" />
      <ellipse cx="12" cy="12" rx="9.2" ry="4.1" transform="rotate(-24 12 12)" />
      <circle cx="19.2" cy="8.6" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}
