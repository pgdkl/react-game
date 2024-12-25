/**
 * Species palette: one chunky control per active species showing an
 * alien avatar, species name, colour name, keyboard digit and a live
 * `+N` preview badge of how many aliens that charge would rescue.
 *
 * Buttons are disabled when a move is impossible (same colour as the
 * active beam or zero reachable aliens) and whenever an overlay is open
 * or the mission is not in play. Accessible names always include the
 * species and colour names plus the preview count.
 */

import { SPECIES, previewMove } from '../game/index.js';
import { useInvalidFlash } from '../hooks/useInvalidFlash.js';
import { speciesStyle } from '../utils/species.js';
import Alien from './Alien.jsx';
import { useGameContext } from './GameContext.js';

/**
 * Renders the palette panel.
 *
 * @param {{
 *   game: object,
 *   overlay: string | null,
 *   started: boolean,
 *   hint?: object | null,
 *   flash?: object | null,
 *   animations?: boolean
 * }} props Engine state and interface flags.
 */
export function SpeciesPalette({
  game,
  overlay = null,
  started = false,
  hint = null,
  flash = null,
  animations = false,
}) {
  const { controller } = useGameContext();
  const { ref: panelRef, invalid } = useInvalidFlash(flash, Boolean(animations));
  const locked = overlay !== null || !started || game.status !== 'playing';
  const buttons = [];

  for (let i = 0; i < game.speciesCount; i += 1) {
    const species = SPECIES[i];
    const preview = previewMove(game, i);
    const count = preview.count;
    const isBeam = i === game.beamColor;
    const isHint = Boolean(hint && hint.color === i);
    const disabled = locked || isBeam || count === 0;
    const classes = ['species-button'];
    if (isBeam) {
      classes.push('is-beam');
    }
    if (isHint) {
      classes.push('is-hint');
    }
    const plural = count === 1 ? '' : 's';
    const label = `Beam ${species.name}, ${species.colorName}: would rescue ${count} alien${plural}`;
    buttons.push(
      <button
        key={i}
        type="button"
        className={classes.join(' ')}
        style={speciesStyle(species)}
        data-species={i}
        data-hint={isHint ? 'true' : undefined}
        aria-label={label}
        aria-keyshortcuts={String(i + 1)}
        disabled={disabled}
        onClick={() => {
          if (controller) {
            controller.selectColor(i);
          }
        }}
      >
        <span className="species-button__avatar" aria-hidden="true">
          <Alien species={i} />
        </span>
        <span className="species-button__text">
          <span className="species-button__name">{species.name}</span>
          <span className="species-button__meta">
            <span className="species-button__color">{species.colorName}</span>
            <kbd className="species-button__kbd" aria-hidden="true">{i + 1}</kbd>
          </span>
        </span>
        <span className="species-button__preview" data-preview={i}>+{count}</span>
        {isHint ? (
          <span className="species-button__hint-tag" aria-hidden="true">Hint</span>
        ) : null}
      </button>,
    );
  }

  return (
    <section
      ref={panelRef}
      className={`panel palette${invalid ? ' is-invalid' : ''}`}
      aria-label="Charge the homing beam"
    >
      <div className="panel-heading">
        <h2 className="panel-heading__title">Charge the homing beam</h2>
        <p className="panel-heading__hint">Pick a species touching your rescued territory.</p>
      </div>
      <div className="species-grid">{buttons}</div>
    </section>
  );
}

export default SpeciesPalette;
