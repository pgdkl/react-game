# Accessibility

Aliens Go Home aims for reliable keyboard, screen-reader and touch operation without a separate "accessible mode". The same controls, labels and announcements serve every player, and the UI test suite exercises dialog semantics, focus management, keyboard rules, live-region text and non-colour species cues.

## Semantics and landmarks

The app renders inside `#root` as a single `.app` div containing:

- `<header class="site-header">` with a decorative logo, the page `<h1>Aliens Go Home</h1>`, a tagline and `<nav class="site-header__actions" aria-label="Game menu">` holding the "How to play" and "Levels" buttons (`aria-haspopup="dialog"`).
- `<main class="game-shell">` with:
  - `<section class="hud" aria-label="Mission status">` containing five `<article>` cards (mission, fuel, rescued, score, swarm streak).
  - `<section class="board-section" aria-label="Alien field">` containing the board (`role="img"` with a descriptive `aria-label`) and a visible beam badge.
  - `<section class="panel palette" aria-label="Charge the homing beam">` with an `<h2>` and the species buttons.
  - `<section class="toolbar" aria-label="Game tools">` with Undo, Hint and Restart.
  - A status ticker containing `<p id="game-status" class="status-line">`.
- `<footer class="site-footer">` with the credit line and a `<ul aria-label="Keyboard shortcuts">`.

Every dialog is rendered as a sibling at the end of `.app`, labelled by its `<h2>` via `aria-labelledby`: `start-title`, `help-title`, `levels-title`, `win-title` or `lose-title`. Dialog sub-sections use `<h3>` headings (`help-steps-title`, `help-species-title`, `help-scoring-title`, `help-controls-title`), and stat summaries use `<dl>`/`<dt>`/`<dd>` with `aria-label`s such as "Mission results" and "Mission summary".

All icons are inline SVG with `aria-hidden="true"` and `focusable="false"`. Buttons always include visible text or an explicit accessible label, so no control relies on an icon alone.

## Species are never colour-only

Each of the six species has three simultaneous identifiers:

1. **Species name** — Zog, Blip, Zap, Gloop, Zarn, Pox.
2. **Colour name** — Lime, Sky, Sun, Coral, Grape, Tangerine.
3. **Eye count and face** — 2, 1, 3, 2, 1 and 3 eyes respectively, drawn on distinct SVG avatars (`data-species-id`, `data-eyes`).

Where species appear:

- Palette buttons show the avatar, species name, colour name, keyboard digit and preview count, and their `aria-label` reads `Beam <Name>, <Colour>: would rescue <count> alien(s)`.
- The How to play dialog includes a six-species legend listing avatar, name, colour name and eye label (`eyesLabel` formats "1 eye", "2 eyes", "3 eyes").
- The board section shows a visible "Beam: <Name> · <Colour>" badge.
- Board cells are decorative children of a `role="img"` grid; the accessible summary names the beam species.

## Palette buttons

`SpeciesPalette` renders exactly `game.speciesCount` real `<button type="button">` elements in index order, with:

- `data-species={i}`, preview badge `data-preview={i}` showing `+count`, and `data-hint="true"` when matching the active hint.
- `aria-label="Beam <Name>, <Colour>: would rescue <count> alien<s>"` computed from `previewMove(game, i)`.
- `aria-keyshortcuts="1"` … `"6"` matching the species index + 1.
- `disabled` when any overlay is open, the mission has not started or is not playing, the species equals the current beam colour, or the preview count is zero. The current beam button keeps a visible "Beam" tag and is never actionable; disabled buttons are removed from the tab order automatically.

Because buttons are disabled when no capture is possible, pointer users cannot make illegal moves by clicking. Keyboard digits bypass the disabled attribute (they call the controller), so an unproductive digit is answered with an invalid flash and a polite explanation instead of silence.

## Board summary

`Board.buildBoardSummary(game)` produces the live-updating `aria-label` of the `.board[role="img"]`:

```text
Level <level> field, <cols> by <rows>. <capturedCount> of <totalAliens> aliens aboard. Beam colour <Name>.
```

The grid cells are ordinary `<div>` elements with `data-row`, `data-col`, `data-species`, `data-captured`, `data-home` and `data-beam`; they are not focusable and not individually announced, so screen-reader users get a concise position summary rather than 25–121 redundant items. State changes are also narrated through the live region.

## Live region

`StatusLine` always renders:

```html
<p id="game-status" class="status-line" role="status" aria-live="polite" aria-atomic="true">…</p>
```

The default helper text is "Pick a species to charge the homing beam. Rescue every alien before the fuel runs out." Every meaningful event writes a complete sentence into `ui.announcement`, which re-renders this paragraph atomically:

- mission intro on start, restart, next level and level selection;
- move results with species name, count, points, fuel left, score and win/loss outcome;
- rejection reasons ("The beam is already Zap.", "Blip can't reach the homing field yet.", "Moves are locked right now.");
- hints (feasible and infeasible) and "No hint available right now.";
- undo confirmations and "Nothing to undo yet."

Because the text is replaced inside a persistent live region with `aria-atomic="true"`, screen readers announce the full new sentence. Visually the paragraph is a mission ticker with a reserved minimum height.

## Dialogs

Every overlay uses `Modal`, which renders:

- a fixed backdrop `.overlay` carrying `data-overlay="start" | "help" | "levels" | "win" | "lose"`;
- a panel with `role="dialog"`, `aria-modal="true"`, `aria-labelledby="<heading id>"` and `tabIndex={-1}`.

Focus and dismissal rules per dialog:

| Dialog | Initial focus | Tab trap | Escape | Backdrop click | Focus on close |
| --- | --- | --- | --- | --- | --- |
| Start | `[data-action="play"]` | Yes | Ignored | Ignored | Play proceeds to the game and focuses the first enabled species |
| Help | `[data-action="close-help"]` | Yes | Closes | Closes | Restores the triggering control, falling back to the first enabled species |
| Levels | First `[data-level]` button | Yes | Closes | Closes | Restores the trigger after closing; selecting a level starts it and focuses the palette |
| Win | `[data-action="next-level"]` | Yes | Ignored | Ignored | Next Level / Replay Level focus the palette |
| Lose | `[data-action="try-again"]` | Yes | Ignored | Ignored | Try Again / Start from Level 1 focus the palette |

`Modal` moves focus on mount: it first tries the configured initial selector, otherwise the first focusable element, otherwise the dialog itself. `trapTabKey` keeps `Tab` and `Shift+Tab` cycling through enabled controls inside the dialog, wrapping from last to first and first to last. `Header` records the trigger with `rememberFocusTarget`; when Help or Levels closes, focus returns to that trigger if it is still connected, enabled and outside an overlay, otherwise to the first enabled species button. The palette and toolbar are disabled while any overlay is open, so background controls cannot be activated by pointer or shortcut. Start, Win and Lose additionally require an explicit button choice.

## Keyboard support

`resolveShortcut(event, context)` in `src/utils/keyboard.js` defines the rules; `useGameShortcuts` listens on `window` while the app is mounted and removes the listener on unmount or `destroy()`.

| Key | Context | Action |
| --- | --- | --- |
| `1`–`6` | Playing, no overlay, index `< speciesCount` | Charge that species (invalid/same/unreachable digits produce feedback) |
| `U` or `u` | Playing, no overlay | Undo |
| `H` or `h` | Playing, no overlay | Show hint |
| `R` or `r` | Playing, no overlay | Restart and focus the palette |
| `Escape` | Help or Levels open | Close the dialog |
| `Enter` / `Space` | Focused button | Native button activation (never intercepted) |
| `Tab` / `Shift+Tab` | Dialog open | Trapped inside the dialog |

Ignored situations:

- `event.defaultPrevented` is true.
- Ctrl, Meta or Alt is held (Shift is allowed so uppercase letters work).
- The event target is an `input`, `textarea`, `select`, contenteditable host, or inside an editable ancestor (unless `contenteditable="false"`).
- Any overlay other than Help/Levels is open (all shortcuts including Escape are ignored).
- Help or Levels is open and the key is not Escape.
- The mission has not started or its status is not `playing`.

Toolbar buttons advertise their bindings with `aria-keyshortcuts="U"`, `"H"` and `"R"`; palette buttons use `"1"`–`"6"`. Visible `kbd` chips appear in the palette, footer, Help dialog and titles.

## Focus visibility and touch targets

- `base.css` applies `:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 3px; }` globally and repeats it for buttons, links and `[tabindex]`; the focus colour is gold `#ffd166` on dark surfaces. No rule removes outlines for keyboard users.
- The Hint button adds a gold `.is-active` style while a hint is showing; hinted palette buttons gain a gold outline/label in addition to the announcement.
- Interactive targets: header pills, toolbar buttons and tool buttons are at least 44px tall; palette buttons at least 56–58px; level buttons at least 62px; modal buttons 46–48px. Modal action rows wrap on narrow viewports, and the layout has no horizontal overflow at 360px.

## Motion, contrast and perception

- `@media (prefers-reduced-motion: reduce)` reduces all animation/transition durations to 0.01 ms, runs animations once and disables smooth scrolling. The invalid-move shake skips Web Animations when reduced motion is preferred.
- `startGame(root, { animations: false })` sets `data-animations="off"` on `.app`, disabling all CSS animations/transitions and hook timers; flashes still update the live region, and class/hook states are suppressed.
- Text uses high-contrast tokens on dark panels: `#f4f7ff`, `#d8e0fa` and `#a6b2d9` against surfaces around `#070a1c`–`#1b2352`; body-muted text exceeds a 4.5:1 ratio. Focus rings are gold; error states combine a rose border/glow with an explanatory sentence rather than colour alone.
- Low fuel is conveyed by the numeric count, the "/ moves" total, the warning meta copy ("Low fuel — plan ahead.") and the `data-low="true"` hook, not only by an amber tint.
- Win/lose state is written in headings, copy, stat labels and live announcements, with distinct crest icons in addition to colour.

## Test coverage notes

- `tests/ui/dialogs-a11y.test.jsx` (8 tests): help dialog semantics and background locking, roster/rules/scoring/controls content, close via button/Escape/backdrop with trigger focus restored, Tab trapping on single-button help and multi-button start/levels dialogs, backdrop closing for levels, and landmark/toolbar shortcut/visible button-name checks.
- `tests/ui/keyboard.test.jsx` (10 tests): digits 1–6, out-of-range digits, `H`/`U`/`R`, uppercase, modifier blocking, editable targets, native Enter activation, Escape behaviour while dialogs are open, ignored shortcuts on result overlays and listener removal on destroy.
- `tests/ui/board-hud-palette.test.jsx` (11 tests): board role and summary updates, species eye counts and colour variables, palette accessible names, key shortcuts and disabled states.
- `tests/ui/animations-helpers.test.jsx` (10 tests): overlay/keyboard/focus helper behaviour, `data-animations`, reduced-motion-aware shake skip and timer cleanup.
- `tests/ui/hint.test.jsx`, `gameplay.test.jsx`, `start-controller.test.jsx`, `win-flow.test.jsx`, `lose-flow.test.jsx`, `undo-restart-levels.test.jsx` and `persistence.test.jsx` assert live-region announcements for moves, hints, undo, locks, results and intro messages.

Automated tests do not compute contrast ratios or run a screen reader; the colour tokens and spoken labels are reviewed by hand alongside the DOM tests.
