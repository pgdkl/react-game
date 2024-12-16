/**
 * Alien field board.
 *
 * Renders the pure engine board as a CSS grid of rounded cells. Every
 * cell carries `data-row`, `data-col`, `data-species`, `data-captured`,
 * `data-home` and `data-beam` hooks. Rescued cells show a glass homing
 * dome and dock check badge; stranded cells idle-bob. The grid itself is
 * exposed as a single image with a descriptive live-updating summary.
 */

import { SPECIES } from '../game/index.js';
import { captureCellKey, useCaptureFlash } from '../hooks/useCaptureFlash.js';
import { useInvalidFlash } from '../hooks/useInvalidFlash.js';
import { beamStyle, speciesStyle } from '../utils/species.js';
import Alien from './Alien.jsx';
import { CheckIcon } from './icons.jsx';

/**
 * Builds the accessible summary for the board image role.
 *
 * @param {object} game Engine state.
 * @returns {string} Screen-reader summary of level, size, rescued count and beam colour.
 */
export function buildBoardSummary(game) {
  const beam = SPECIES[game.beamColor] || SPECIES[0];
  return `Level ${game.level} field, ${game.cols} by ${game.rows}. ${game.capturedCount} of ${game.totalAliens} aliens aboard. Beam colour ${beam.name}.`;
}

/**
 * Renders the board panel.
 *
 * @param {{
 *   game: object,
 *   flash?: object | null,
 *   animations?: boolean
 * }} props Engine state plus optional flash and animation flag.
 */
export function Board({ game, flash = null, animations = false }) {
  const capture = useCaptureFlash(game, Boolean(animations));
  const { ref: frameRef, invalid } = useInvalidFlash(flash, Boolean(animations));
  const beam = SPECIES[game.beamColor] || SPECIES[0];
  const summary = buildBoardSummary(game);
  const cells = [];
  for (let row = 0; row < game.rows; row += 1) {
    for (let col = 0; col < game.cols; col += 1) {
      const color = game.board[row][col];
      const captured = Boolean(game.captured[row][col]);
      const species = SPECIES[color] || SPECIES[0];
      const index = row * game.cols + col;
      const cellKey = captureCellKey(row, col);
      const isNew = capture.active && capture.cells.has(cellKey);
      cells.push(
        <div
          key={cellKey}
          className={`cell${isNew ? ' cell--new' : ''}`}
          style={speciesStyle(species, { '--i': index % 11 })}
          data-row={row}
          data-col={col}
          data-species={color}
          data-captured={String(captured)}
          data-home={captured ? 'true' : 'false'}
          data-beam={captured && color === game.beamColor ? 'true' : 'false'}
        >
          <Alien species={species} aboard={captured} />
          {captured ? (
            <>
              <span className="cell__dome" aria-hidden="true" />
              <span className="cell__dock" aria-hidden="true">
                <CheckIcon />
              </span>
            </>
          ) : null}
        </div>,
      );
    }
  }

  return (
    <section className="board-section" aria-label="Alien field">
      <div className="board-section__bar">
        <p className="board-section__title">Homing field</p>
        <p className="board-section__beam" style={beamStyle(beam)}>
          <span className="board-section__beam-orb" aria-hidden="true" />
          <span>
            Beam: <strong>{beam.name}</strong> · {beam.colorName}
          </span>
        </p>
      </div>
      <div
        className={`board-frame${capture.active ? ' board-frame--capture' : ''}${invalid ? ' is-invalid' : ''}`}
        ref={frameRef}
      >
        <div
          className={`board${capture.active ? ' board--capture' : ''}`}
          role="img"
          aria-label={summary}
          style={{
            '--rows': game.rows,
            '--cols': game.cols,
            '--board-aspect': `${game.cols} / ${game.rows}`,
          }}
        >
          {cells}
        </div>
      </div>
    </section>
  );
}

export default Board;
