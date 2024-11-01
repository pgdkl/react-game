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
