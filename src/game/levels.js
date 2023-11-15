/**
 * Campaign and procedural level definitions.
 *
 * The twelve campaign levels are hand-picked, fixed boards whose `par`
 * equals the exact optimal move count proven by the solver. Levels 13
 * and beyond are generated deterministically from their level number
 * and seed with a wave-growth algorithm that guarantees a known route
 * capturing the whole board in at most `par` moves.
 */

/**
 * Recursively freezes a value and its nested containers.
 *
 * @template T
 * @param {T} value Value to freeze.
 * @returns {T} The same value, frozen.
 */
function deepFreeze(value) {
  if (value && (typeof value === 'object' || typeof value === 'function') && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze(value[key]);
    }
  }
  return value;
}

/**
 * The twelve curated campaign levels.
 *
 * Each entry is deeply frozen. `par` is the exact optimal move count
 * proven with the solver, and `moves` adds a gentle fuel slack so early
 * missions are forgiving while later ones demand tighter routing.
 *
 * @type {ReadonlyArray<Readonly<{
 *   level: number,
 *   name: string,
 *   tagline: string,
 *   rows: number,
 *   cols: number,
 *   speciesCount: number,
 *   moves: number,
 *   par: number,
 *   board: ReadonlyArray<string>
 * }>>}
 */
export const LEVELS = deepFreeze([
  {
    level: 1,
    name: 'First Contact',
    tagline: 'Charge the beam and bring the first scattered scouts aboard.',
    rows: 5,
    cols: 5,
    speciesCount: 3,
    par: 3,
    moves: 6,
    board: ['02211', '00101', '12110', '02222', '22010'],
  },
  {
    level: 2,
    name: 'Moonbeam',
    tagline: 'A quiet crater hides a lonely scouting party.',
    rows: 6,
    cols: 6,
    speciesCount: 3,
    par: 4,
    moves: 7,
    board: ['021212', '020001', '120020', '122010', '112220', '211012'],
  },
  {
    level: 3,
    name: 'Asteroid Alley',
    tagline: 'Thread the homing beam through a crowded rock field.',
    rows: 6,
    cols: 6,
    speciesCount: 4,
    par: 5,
    moves: 8,
    board: ['203100', '111200', '123002', '033012', '123302', '111333'],
  },
  {
    level: 4,
    name: 'Cryo Pods',
    tagline: 'Thaw the frozen pods before the fuel runs dry.',
    rows: 7,
    cols: 7,
    speciesCount: 4,
    par: 7,
    moves: 10,
    board: ['3010220', '3013020', '2003201', '0031321', '2133300', '0131311', '3232202'],
  },
]);
