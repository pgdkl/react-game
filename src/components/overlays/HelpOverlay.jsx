/**
 * How to play dialog: core steps, the six-species roster, scoring and
 * star rules plus keyboard controls. Dismissible with Escape, backdrop
 * click or the Got it button; focus returns to the triggering control.
 */

import { SPECIES } from '../../game/index.js';
import { eyesLabel, speciesStyle } from '../../utils/species.js';
import Alien from '../Alien.jsx';
import { useGameContext } from '../GameContext.js';
import Modal from '../Modal.jsx';

/** Core rules shown as a numbered list. */
const STEPS = [
  {
    title: 'Charge the beam',
    text: "The mothership's homing beam starts on the top-left species. Every alien of that species connected to the ship is already aboard.",
  },
  {
    title: 'Rescue a species',
    text: 'Choose a different species that touches your rescued territory. Its whole connected group beams aboard and fuel drops by 1.',
  },
  {
    title: 'Win or lose',
    text: 'Bring every alien aboard to win and earn bonus points for unused fuel. If fuel hits zero with aliens still stranded, the mission is lost.',
  },
];

/**
 * Renders the help dialog.
 */
export function HelpOverlay() {
  const { controller } = useGameContext();
  const close = () => {
    if (controller) {
      controller.closeOverlay();
    }
  };

  return (
    <Modal
      overlay="help"
      labelledBy="help-title"
      className="modal--help"
      initialFocusSelector='[data-action="close-help"]'
      restoreFocus
      closeOnBackdrop
      onBackdropClose={close}
    >
      <div className="modal__header">
        <p className="eyebrow">Field manual</p>
        <h2 id="help-title" className="modal__title">How to play</h2>
        <p className="modal__lede modal__lede--muted">
          Guide the mothership&apos;s homing beam across the field, beam every stranded alien aboard and
          spend your fuel wisely.
        </p>
      </div>

      <section className="help-section" aria-labelledby="help-steps-title">
        <h3 id="help-steps-title" className="help-section__title">Three simple steps</h3>
        <ol className="help-steps">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span className="help-steps__num" aria-hidden="true">{index + 1}</span>
              <p>
                <strong>{step.title}.</strong> {step.text}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="help-section" aria-labelledby="help-species-title">
        <h3 id="help-species-title" className="help-section__title">Species roster</h3>
        <ul className="species-legend" aria-label="Alien species">
          {SPECIES.map((species) => (
            <li key={species.id} className="legend-item" style={speciesStyle(species)}>
              <span className="legend-item__avatar" aria-hidden="true">
                <Alien species={species} />
              </span>
              <span className="legend-item__text">
                <span className="legend-item__name">{species.name}</span>
                <span className="legend-item__meta">{species.colorName} · {eyesLabel(species.eyes)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="help-section" aria-labelledby="help-scoring-title">
        <h3 id="help-scoring-title" className="help-section__title">Scoring &amp; stars</h3>
        <ul className="score-notes">
          <li>
            <strong>Rescue points:</strong> 10 points per alien plus 5 bonus points for every extra alien in the same move.
          </li>
          <li>
            <strong>Swarm streak:</strong> rescue 2 or more in a move to multiply its points — ×2, ×3, ×4, then ×5 for consecutive swarms. A single rescue resets the streak.
          </li>
          <li>
            <strong>Fuel bonus:</strong> every unused fuel unit adds 25 points once all aliens are safely home.
          </li>
          <li>
            <strong>Stars:</strong> finish with 35% of your fuel for 3 stars, 15% for 2 stars, or any win for 1 star.
          </li>
        </ul>
      </section>

      <section className="help-section" aria-labelledby="help-controls-title">
        <h3 id="help-controls-title" className="help-section__title">Controls</h3>
        <ul className="key-list" aria-label="Keyboard controls">
          <li>
            <span className="key-list__keys"><kbd>1</kbd>–<kbd>6</kbd></span> Charge species
          </li>
          <li>
            <span className="key-list__keys"><kbd>U</kbd></span> Undo
          </li>
          <li>
            <span className="key-list__keys"><kbd>H</kbd></span> Hint
          </li>
          <li>
            <span className="key-list__keys"><kbd>R</kbd></span> Restart
          </li>
          <li>
            <span className="key-list__keys"><kbd>Esc</kbd></span> Close dialogs
          </li>
        </ul>
      </section>

      <div className="modal__actions modal__actions--end">
        <button
          type="button"
          className="btn btn--primary"
          data-action="close-help"
          onClick={close}
        >
          Got it
        </button>
      </div>
    </Modal>
  );
}

export default HelpOverlay;
