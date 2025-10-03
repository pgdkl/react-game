# Design

Aliens Go Home uses a "cosmic arcade / mission control" visual identity: deep indigo space, glowing violet, cyan and magenta accents, warm gold for rewards, and six vivid species colours borrowed directly from the engine roster. Everything is built from CSS gradients, shadows and inline SVG — no images, icon fonts, external fonts or CDNs.

## Design tokens (`src/styles/tokens.css`)

`tokens.css` declares `color-scheme: dark` and all shared custom properties on `:root`.

| Group | Tokens |
| --- | --- |
| Space surfaces | `--space-void #05071a`, `--space-deep #070a1c`, `--space-mid #0b1026`, `--space-raise #131a3e` |
| Glass fills | `--glass rgba(18, 24, 56, 0.72)`, `--glass-strong rgba(14, 19, 46, 0.9)`, `--glass-soft rgba(24, 32, 74, 0.55)`, `--panel-bg`, `--card-bg`, `--well-bg` gradients |
| Borders | `--border rgba(140, 170, 255, 0.18)`, `--border-strong rgba(155, 195, 255, 0.36)`, `--border-glow rgba(76, 216, 255, 0.55)` |
| Accents | `--violet #7c5cff`, `--violet-soft #b790ff`, `--cyan #4cd8ff`, `--cyan-soft #9be9ff`, `--magenta #ff4fa3`, `--lime #7ef29d`, `--gold #ffd166`, `--coral #ff7c95`, `--orange #ffa25e` |
| Text | `--text #f4f7ff`, `--text-soft #d8e0fa`, `--text-muted #a6b2d9`, `--ink #060a1c` |
| Semantic | `--success #7ef29d`, `--danger #ff6b8b`, `--danger-soft #ffb3c2`, `--warning #ffd166`, `--focus-ring #ffd166`, `--focus-ring-soft rgba(255, 209, 102, 0.45)` |
| Typography | `--font-display: 'Avenir Next', 'Segoe UI', system-ui, -apple-system, sans-serif`; `--font-body: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`; `--font-mono: 'SFMono-Regular', 'Cascadia Mono', Consolas, 'Liberation Mono', monospace` |
| Layout | `--layout-max: 1120px`, `--layout-gutter: 24px` (overridden to `16px` at `<= 640px`) |
| Species | `--species-0..5` hex values plus `-dark` and `-accent` variants mirroring `SPECIES` in `src/game/constants.js` |
| Spacing | `--space-1` 4px, `-2` 8px, `-3` 12px, `-4` 16px, `-5` 20px, `-6` 24px, `-7` 32px, `-8` 40px |
| Radii | `--radius-xs 8px`, `-sm 12px`, `-md 18px`, `-lg 24px`, `-xl 28px`, `--radius-pill 999px` |
| Elevation | `--shadow-panel`, `--shadow-card`, `--shadow-float`, `--glow-violet`, `--glow-cyan`, `--glow-gold`, `--glow-danger` |
| Motion | `--ease-out cubic-bezier(0.22, 0.8, 0.28, 1)`, `--ease-pop cubic-bezier(0.34, 1.56, 0.64, 1)`, `--transition-fast 140ms ease`, `--transition-med 220ms var(--ease-out)`, `--transition-slow 360ms var(--ease-out)` |
| Depth | `--z-header: 10`, `--z-overlay: 100` |

The six species colours in the stylesheet match the engine exactly:

| Index | Species | Hex | Dark | Accent |
| ---: | --- | --- | --- | --- |
| 0 | Zog (Lime) | `#7ef29d` | `#17683a` | `#dcffe8` |
| 1 | Blip (Sky) | `#62c7ff` | `#145a94` | `#e0f5ff` |
| 2 | Zap (Sun) | `#ffd166` | `#966006` | `#fff5d6` |
| 3 | Gloop (Coral) | `#ff7c95` | `#9e2142` | `#ffe2e9` |
| 4 | Zarn (Grape) | `#b790ff` | `#52279c` | `#eee3ff` |
| 5 | Pox (Tangerine) | `#ffa25e` | `#9d470d` | `#ffe9d6` |

`speciesStyle()` in `src/utils/species.js` writes `--species-hex`, `--species-dark` and `--species-accent` inline per element; cells, palette buttons and legend entries therefore theme themselves from engine metadata.

## Typography

- Headings use `--font-display` with heavy weights and tight tracking; the brand title and modal titles use a white-to-cyan-to-violet gradient clipped to the text. The win title uses the same gradient treatment.
- Body copy is `16px/1.5` in `--font-body`; helper and meta text sits at 0.68–0.84rem in `--text-muted` / `--text-soft`.
- Labels and eyebrow lines (such as "Cosmic rescue puzzle", "Mission complete" and "Field manual") use uppercase, 0.14em tracking and small sizes.
- HUD numbers are bold display figures; code-like hints use `--font-mono` inside `kbd` chips with a dark inset fill and subtle bottom border.
- No web fonts are downloaded; Avenir Next and SFMono fall back gracefully through system stacks.

## Layout and responsive strategy

`base.css` resets box sizing, margins, lists and buttons, applies smooth font rendering, sets `overflow-x: hidden` on `body`, and styles `kbd`, `::selection`, focus rings and `.sr-only`. `layout.css` arranges the shell:

- `.app` is a full-height flex column with layered radial gradients (violet glow top-right, cyan left, magenta lower-right) over a vertical deep-space gradient. A fixed, `aria-hidden` `.starfield` sits behind content with two repeating radial-gradient star layers (one twinkling) and three blurred colour orbs (violet, cyan, magenta).
- `.site-header` and `.site-footer` cap at `--layout-max` (1120px) with `--layout-gutter` padding. `.game-shell` holds the HUD and play layout at the same max width.
- `.hud` is a five-column grid on desktop: the level card takes `minmax(190px, 1.55fr)` and the other four cards share the rest. Cards are glass panels with a thin top accent bar, micro-label, bold value and meta caption.
- `.game-layout` is a two-column grid: `minmax(0, 560px)` for the board section and `minmax(320px, 420px)` for the side panel, centred with `max-width: 1020px`. The side panel stacks the palette panel, toolbar and status ticker with 12px gaps.
- `.board` uses `display: grid`, `grid-template-columns: repeat(var(--cols), minmax(0, 1fr))` and `aspect-ratio: var(--board-aspect)`, so every board from 5×5 to 11×11 stays square and fluid. Cell gaps use `clamp(3px, 0.6vw, 6px)`.

Breakpoints and viewport-specific rules:

| Media query | Effect |
| --- | --- |
| `min-width: 981px` (default desktop) | Two-column board + side panel; 5-column HUD |
| `min-width: 981px and max-height: 840px` | Compact header padding; board column capped at `min(520px, calc(100vh - 344px))` so short laptops fit |
| `max-width: 980px` | Single-column play layout capped at 600px; HUD becomes 4 columns with the level card spanning the row |
| `max-width: 720px` | HUD becomes 2 columns; slightly smaller HUD padding and values |
| `max-width: 640px` | Gutter 16px; header brand takes a full row with menu pills sharing the next row; 8px board-section padding, 5px frame padding and 2–5px grid gaps; palette buttons slightly shorter; modal padding, titles, stat cards, legend and single-column level list compress |
| `max-width: 400px` | Smaller brand title/tagline and tighter footer key gaps |
| `max-width: 380px` | Tighter stat cards and modal buttons |

The palette is a two-column grid on all sizes; an odd last button spans both columns. The toolbar is a three-column grid. Levels use a two-column grid on wide screens and one column at `<= 640px`. The species legend is two columns. Stat grids are three columns, except the win results grid which is two columns; at `<= 640px` their gaps and card padding tighten.

## Component styling

- **Header:** 54px rounded logo tile with layered radial gradients and violet glow; gradient brand title; two glass `.pill-button` controls (`min-height: 44px`) with 17px SVG icons.
- **HUD cards:** `.hud-card` glass gradient surfaces with rounded corners, inner highlight and a top accent pseudo-element. The fuel card switches to a rose danger treatment (`.hud-card--low`) at three or fewer moves, with a `--danger`-tinted border and glow and text in `--danger-soft` (`#ffd0da` for the number). The progress bar is an 8px dark well with a lime → cyan → violet gradient fill whose width is set inline from `progressPercent` and animates over 340 ms. The streak card glows gold when `data-active="true"` and its number bumps briefly on score increases via `.is-bumping`.
- **Board:** `.board-section` is a rounded 30px glass panel with a top bar showing "Homing field" and a beam pill (`Beam: <Name> · <Colour>`) with a glowing orb in the beam colour. `.board-frame` is a darker inset well with violet and cyan radial highlights, inner shadow and a capture state (`--capture`) that adds a cyan glow; `.is-invalid` adds a rose border/glow. Cells are rounded dark tiles tinted faintly by `--species-hex`. Stranded aliens bob gently (`alien-bob`, 3.4 s, staggered by `--i`). Rescued cells are brighter and tinted, with a glass `.cell__dome` (highlight streak, species border, inner glow) and a round `.cell__dock` check badge in the species colour. Newly rescued cells receive `.cell--new`, running `cell-pop`, `dome-in`, `alien-home` and `capture-flash` over 480 ms; `.board--capture` runs a 480 ms brightness sweep.
- **Alien avatars:** `Alien.jsx` draws a 64×64 SVG blob with two antennae and dots, side arms, a body path filled with `--species-hex` and stroked in `--species-dark`, belly/accent highlights, one, two or three eyes per `SPECIES[i].eyes`, and a smile (open grin when `aboard`). Eye layouts are fixed per count in `EYE_LAYOUTS`.
- **Palette:** each `.species-button` is a chunky 58px-tall control with a species-tinted gradient, species-coloured border, avatar, name, colour name, `kbd` digit chip and a right-aligned `+N` preview pill. Disabled buttons drop to 56% opacity with reduced saturation; the current beam species stays brighter (82%) and carries a small "Beam" tag via `.species-button.is-beam::before`. Hinted species pulse with a gold outline (`[data-hint="true"]`, `hint-pulse` keyframes) and show a gold "Hint" tag.
- **Toolbar:** glass strip with three equal `.tool-button` cells (44px min height, icon + label). Disabled buttons fade to 45% opacity; the Hint button gains a gold `.is-active` state while a hint is displayed.
- **Status ticker:** a glass panel with a cyan satellite icon tile and the `#game-status` paragraph in `--text-soft` with a reserved two-line minimum height to avoid layout jumps.
- **Modal and overlays:** fixed blurred backdrop (`.overlay`, `rgba(4, 6, 20, 0.78)` plus `backdrop-filter: blur(8px)`, tinted per overlay) with a centred `.modal` up to 560–640px wide (600px start, 640px help, 620px levels, 540px result). Modals use multi-layer gradients, a glowing border, 28px radius, deep drop shadow and scroll internally with `max-height: calc(100dvh - 40px)`. Buttons are 48px tall pills (`.btn--primary` in violet→cyan gradient, `.btn--ghost` glass). Stat cards share a three-column grid with micro labels and bold values; the score card on the win screen uses gold accents. Stars are inline SVG; filled stars are gold with pop-in animation and unfilled stars are dim outlines on the win screen.

## Motion and reduced motion

Animations are decorative and short (140–480 ms, plus ambient bob and twinkle). Named keyframes: `star-twinkle`, `overlay-in`, `modal-in`, `alien-bob`, `cell-pop`, `dome-in`, `alien-home`, `capture-flash`, `board-beam`, `score-bump`, `hint-pulse` and `star-pop`.

Two opt-outs are always honoured:

- `@media (prefers-reduced-motion: reduce)` collapses animation and transition durations to 0.01 ms, limits iteration count to 1 and disables smooth scrolling. `useInvalidFlash` additionally checks the same media query before calling `Element.animate`.
- `.app[data-animations='off']` (set when `startGame` receives `animations: false`) forces `animation: none`, `transition: none` and `scroll-behavior: auto` on every element and pseudo-element inside the app. Hooks also skip state changes and timers, so no transient classes appear.

## Focus, contrast and touch

- Every interactive element is a real button with a visible `:focus-visible` outline: `3px solid var(--focus-ring)` (`#ffd166`) with `3px` offset, defined in `base.css`.
- Text colours on the dark surfaces use `--text` (`#f4f7ff`), `--text-soft` (`#d8e0fa`) and `--text-muted` (`#a6b2d9`), all comfortably above 4.5:1 for body copy. Disabled controls communicate state through `disabled`, reduced opacity and (for palette buttons) the preview text; the live region still narrates why a keyboard-triggered move was rejected.
- Species are never colour-only: names, colour names and 1–3 eye faces always accompany colour.
- Touch targets: pill buttons and tool buttons are at least 44px tall, palette buttons 56–58px, modal primary/ghost buttons 46–48px, level buttons at least 62px, and the start/win/lose action rows wrap on narrow screens.

## Evolution from the 2019 scaffold

The 2019 prototype rendered a single `<h1>` showing the Redux message "Integrate React and Redux" inside a bare Create React App `index.css` (system font, body reset). The rebuild replaced that with a token-driven design system, a starfield background, glass panels, a responsive two-column play layout, a custom SVG alien avatar set, animated capture feedback and five modal flows — while keeping the React + Redux foundation and the system-font, dependency-light spirit of the original scaffold.
