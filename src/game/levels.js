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
  {
    level: 5,
    name: 'Nebula Drift',
    tagline: 'A glowing cloud scatters the fleet across the sky.',
    rows: 8,
    cols: 8,
    speciesCount: 4,
    par: 8,
    moves: 11,
    board: ['33313131', '03023100', '03003032', '20301210', '12232322', '03332221', '12111011', '21201013'],
  },
  {
    level: 6,
    name: 'Comet Tail',
    tagline: "Ride the comet's wake and gather every straggler.",
    rows: 8,
    cols: 8,
    speciesCount: 5,
    par: 9,
    moves: 11,
    board: ['00024202', '10123310', '14324002', '14312222', '04341014', '23234244', '13000002', '04311042'],
  },
  {
    level: 7,
    name: 'Star Nursery',
    tagline: 'Young stars and younger aliens need a ride home.',
    rows: 9,
    cols: 9,
    speciesCount: 5,
    par: 10,
    moves: 12,
    board: [
      '003034124',
      '004121033',
      '040003111',
      '123101144',
      '004104143',
      '021141213',
      '222304232',
      '211034223',
      '333222431',
    ],
  },
  {
    level: 8,
    name: 'Wormhole Run',
    tagline: 'Twisting shortcuts reward a well-planned charge.',
    rows: 9,
    cols: 9,
    speciesCount: 5,
    par: 11,
    moves: 13,
    board: [
      '441320023',
      '202033031',
      '223332100',
      '320211023',
      '114331014',
      '041043100',
      '311241224',
      '434211020',
      '101440104',
    ],
  },
  {
    level: 9,
    name: 'Galactic Core',
    tagline: 'Dense clusters guard the bright heart of the galaxy.',
    rows: 9,
    cols: 9,
    speciesCount: 6,
    par: 12,
    moves: 14,
    board: [
      '555455204',
      '251234341',
      '241344301',
      '503342120',
      '254240121',
      '445252005',
      '133005020',
      '451425354',
      '111534015',
    ],
  },
  {
    level: 10,
    name: 'Void Garden',
    tagline: 'Rare blooms of colour float in the quiet dark.',
    rows: 10,
    cols: 10,
    speciesCount: 6,
    par: 14,
    moves: 16,
    board: [
      '3453021403',
      '4033022125',
      '5553445154',
      '1323414334',
      '5250324530',
      '3100205113',
      '3224411110',
      '1253231520',
      '0301244423',
      '5124452550',
    ],
  },
  {
    level: 11,
    name: 'Gravity Well',
    tagline: 'Heavy orbits pull the swarm in every direction.',
    rows: 10,
    cols: 10,
    speciesCount: 6,
    par: 15,
    moves: 16,
    board: [
      '4542500022',
      '2542130401',
      '0423153001',
      '4150045124',
      '2502004354',
      '5521133244',
      '0232110543',
      '0200554440',
      '3123325011',
      '5402531321',
    ],
  },
  {
    level: 12,
    name: 'Homebound',
    tagline: 'One last charge to bring the whole crew home.',
    rows: 10,
    cols: 10,
    speciesCount: 6,
    par: 16,
    moves: 17,
    board: [
      '2014025255',
      '4254034203',
      '0411031053',
      '2115443224',
      '4151522045',
      '1422214521',
      '4333043301',
      '4305214243',
      '1322255542',
      '0004314334',
    ],
  },
]);
