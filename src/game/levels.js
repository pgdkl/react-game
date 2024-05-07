/**
 * Campaign and procedural level definitions.
 *
 * The twelve campaign levels are hand-picked, fixed boards whose `par`
 * equals the exact optimal move count proven by the solver. Levels 13
 * and beyond are generated deterministically from their level number
 * and seed with a wave-growth algorithm that guarantees a known route
 * capturing the whole board in at most `par` moves.
 */

import {
  cloneGrid,
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from './board.js';
import { deriveSeed, normalizeSeed, randomInt } from './random.js';

/** Names cycled by procedural levels, each suffixed with an expedition number. */
const PROCEDURAL_NAMES = [
  'Drift Belt',
  'Nova Reach',
  'Comet Cluster',
  'Pulsar Fields',
  'Star Harbor',
  'Galaxy Gate',
];

/** Fixed tagline used by every procedural level. */
const PROCEDURAL_TAGLINE = 'Endless Expedition';

/** First procedurally generated level number. */
const PROCEDURAL_BASE_LEVEL = 13;

/** Number of species used by procedural levels. */
const PROCEDURAL_SPECIES_COUNT = 6;

/** Smallest procedural board edge length. */
const PROCEDURAL_MIN_SIZE = 8;

/** Number of sizes procedural boards cycle through (8..11). */
const PROCEDURAL_SIZE_CYCLE = 4;

/** Base planned route length for procedural levels. */
const PROCEDURAL_BASE_ROUTE = 14;

/** Route length added every five procedural levels. */
const PROCEDURAL_ROUTE_STEP = 5;

/** Upper bound on planned route length. */
const PROCEDURAL_MAX_ROUTE = 26;

/** Fuel slack added on top of the planned route length. */
const PROCEDURAL_FUEL_SLACK = 2;

/** Maximum deterministic attempts tried before giving up (practically unreachable). */
const PROCEDURAL_ATTEMPT_LIMIT = 1024;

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
    tagline: 'Ride the comet\'s wake and gather every straggler.',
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

/**
 * Checks whether a value is a valid campaign level number (1..12).
 *
 * @param {unknown} level Candidate level number.
 * @returns {boolean} True for integer levels covered by the campaign.
 */
export function isCampaignLevel(level) {
  return Number.isInteger(level) && level >= 1 && level <= LEVELS.length;
}

/**
 * Normalises any level-like value into an integer of at least 1.
 *
 * Non-finite, non-numeric or out-of-range low values resolve to 1;
 * fractional finite values are floored.
 *
 * @param {unknown} level Raw level value.
 * @returns {number} Integer level >= 1.
 */
export function normalizeLevel(level) {
  if (typeof level !== 'number' || !Number.isFinite(level) || level < 1) {
    return 1;
  }
  return Math.floor(level);
}

/**
 * Returns the procedural board edge length for a resolved level >= 13.
 *
 * @param {number} level Resolved procedural level.
 * @returns {number} Edge length in 8..11.
 */
function proceduralSize(level) {
  return PROCEDURAL_MIN_SIZE + ((level - PROCEDURAL_BASE_LEVEL) % PROCEDURAL_SIZE_CYCLE);
}

/**
 * Returns the planned route length for a resolved level >= 13.
 *
 * @param {number} level Resolved procedural level.
 * @returns {number} Planned route length in 14..26.
 */
function proceduralRouteLength(level) {
  const steps = Math.floor((level - PROCEDURAL_BASE_LEVEL) / PROCEDURAL_ROUTE_STEP);
  return Math.min(PROCEDURAL_MAX_ROUTE, PROCEDURAL_BASE_ROUTE + steps);
}

/**
 * Returns the unique display name for a resolved procedural level.
 *
 * @param {number} level Resolved procedural level.
 * @returns {string} Name such as `Drift Belt 1`.
 */
function proceduralName(level) {
  const cycleIndex = (level - PROCEDURAL_BASE_LEVEL) % PROCEDURAL_NAMES.length;
  return `${PROCEDURAL_NAMES[cycleIndex]} ${level - (PROCEDURAL_BASE_LEVEL - 1)}`;
}

/**
 * Grows random wave regions over a square board.
 *
 * Wave 0 starts at the top-left cell. Each following wave is grown from
 * the frontier of unassigned cells adjacent to already assigned cells
 * (chaining within the same wave), with organic wave sizes distributed
 * around the remaining average and the final wave absorbing whatever
 * cells remain. Every wave is non-empty and every cell belongs to a wave.
 *
 * @param {number} size Board edge length.
 * @param {number} routeLength Number of waves after wave 0 (the route length).
 * @param {number} rngSeed Initial RNG state.
 * @returns {{ waves: Int32Array, rng: number } | null} Wave ids per cell and RNG state, or null on failure.
 */
function buildWaveGrid(size, routeLength, rngSeed) {
  let rng = rngSeed;
  const total = size * size;
  const waves = new Int32Array(total).fill(-1);
  const inFrontier = new Uint8Array(total);
  const frontier = [];
  const pushFrontier = (idx) => {
    const row = Math.floor(idx / size);
    const col = idx - row * size;
    if (row > 0) {
      const n = idx - size;
      if (waves[n] === -1 && !inFrontier[n]) {
        inFrontier[n] = 1;
        frontier.push(n);
      }
    }
    if (row + 1 < size) {
      const n = idx + size;
      if (waves[n] === -1 && !inFrontier[n]) {
        inFrontier[n] = 1;
        frontier.push(n);
      }
    }
    if (col > 0) {
      const n = idx - 1;
      if (waves[n] === -1 && !inFrontier[n]) {
        inFrontier[n] = 1;
        frontier.push(n);
      }
    }
    if (col + 1 < size) {
      const n = idx + 1;
      if (waves[n] === -1 && !inFrontier[n]) {
        inFrontier[n] = 1;
        frontier.push(n);
      }
    }
  };
  waves[0] = 0;
  pushFrontier(0);
  let assigned = 1;
  for (let wave = 1; wave <= routeLength; wave += 1) {
    const wavesLeft = routeLength - wave + 1;
    const remaining = total - assigned;
    let target;
    if (wave === routeLength) {
      target = remaining;
    } else {
      const average = remaining / wavesLeft;
      const roll = randomInt(rng, 5);
      rng = roll.state;
      const jitter = roll.value - 2;
      const maxAllowed = remaining - (wavesLeft - 1);
      target = Math.max(1, Math.min(maxAllowed, Math.round(average) + jitter));
    }
    let placed = 0;
    while (placed < target && frontier.length > 0) {
      const pick = randomInt(rng, frontier.length);
      rng = pick.state;
      const idx = frontier[pick.value];
      frontier[pick.value] = frontier[frontier.length - 1];
      frontier.pop();
      if (waves[idx] !== -1) {
        continue;
      }
      waves[idx] = wave;
      placed += 1;
      assigned += 1;
      pushFrontier(idx);
    }
    if (placed === 0) {
      return null;
    }
  }
  if (assigned !== total) {
    return null;
  }
  return { waves, rng };
}

/**
 * Chooses a colour for every wave such that consecutive wave colours
 * differ. Wave 0 uses a random colour and each later wave draws uniformly
 * from the five colours that differ from its predecessor.
 *
 * @param {number} routeLength Number of waves after wave 0.
 * @param {number} rngState RNG state after wave growth.
 * @returns {number[]} Wave colours `[s0, s1, ..., sk]`.
 */
function assignWaveColors(routeLength, rngState) {
  let rng = rngState;
  const first = randomInt(rng, PROCEDURAL_SPECIES_COUNT);
  rng = first.state;
  const colors = [first.value];
  for (let i = 1; i <= routeLength; i += 1) {
    const roll = randomInt(rng, PROCEDURAL_SPECIES_COUNT - 1);
    rng = roll.state;
    colors.push((colors[i - 1] + 1 + roll.value) % PROCEDURAL_SPECIES_COUNT);
  }
  return colors;
}

/**
 * Paints every cell with the colour of its wave.
 *
 * @param {number} size Board edge length.
 * @param {Int32Array} waves Wave id per cell in row-major order.
 * @param {number[]} waveColors Colour per wave id.
 * @returns {number[][]} Fresh numeric board.
 */
function buildWaveBoard(size, waves, waveColors) {
  const board = [];
  for (let r = 0; r < size; r += 1) {
    const row = [];
    for (let c = 0; c < size; c += 1) {
      row.push(waveColors[waves[r * size + c]]);
    }
    board.push(row);
  }
  return board;
}

/**
 * Checks that a colour route captures the whole board in at most
 * `route.length` productive moves. A route that completes early is valid
 * because trailing colours are simply not needed.
 *
 * @param {number[][]} board Numeric board.
 * @param {number[]} route Planned route colours.
 * @returns {boolean} True when the route captures every cell within budget.
 */
function routeCapturesBoard(board, route) {
  const total = board.length * board[0].length;
  let captured = initialCaptured(board);
  let beamColor = board[0][0];
  let capturedCount = countCaptured(captured);
  for (let i = 0; i < route.length; i += 1) {
    if (capturedCount === total) {
      return true;
    }
    const color = route[i];
    if (color === beamColor) {
      return false;
    }
    const result = computeCapture(board, captured, color);
    if (result.count === 0) {
      return false;
    }
    captured = result.captured;
    capturedCount += result.count;
    beamColor = color;
  }
  return capturedCount === total;
}

/**
 * Generates the internal procedural record, including the planned route.
 *
 * Attempt 0 is seeded with `deriveSeed('procedural', level, normalizeSeed(seed ?? 0))`.
 * If the random colouring happens to make a planned route step
 * unproductive, later deterministic attempts mix in an attempt counter
 * until a valid route is found.
 *
 * @param {number} level Raw level value.
 * @param {unknown} seed Raw seed value.
 * @returns {{
 *   level: number,
 *   name: string,
 *   tagline: string,
 *   rows: number,
 *   cols: number,
 *   speciesCount: number,
 *   moves: number,
 *   par: number,
 *   board: number[][],
 *   procedural: true,
 *   route: number[]
 * }} Generated record with route `[s1..sk]`.
 */
function generateProceduralCore(level, seed) {
  const resolvedLevel = Math.max(PROCEDURAL_BASE_LEVEL, normalizeLevel(level));
  const resolvedSeed = normalizeSeed(seed ?? 0);
  const size = proceduralSize(resolvedLevel);
  const routeLength = proceduralRouteLength(resolvedLevel);
  const baseSeed = deriveSeed('procedural', resolvedLevel, resolvedSeed);
  for (let attempt = 0; attempt < PROCEDURAL_ATTEMPT_LIMIT; attempt += 1) {
    const attemptSeed = attempt === 0
      ? baseSeed
      : deriveSeed('procedural', resolvedLevel, resolvedSeed, attempt);
    const grid = buildWaveGrid(size, routeLength, attemptSeed);
    if (!grid) {
      continue;
    }
    const waveColors = assignWaveColors(routeLength, grid.rng);
    const board = buildWaveBoard(size, grid.waves, waveColors);
    const route = waveColors.slice(1);
    if (routeCapturesBoard(board, route)) {
      return {
        level: resolvedLevel,
        name: proceduralName(resolvedLevel),
        tagline: PROCEDURAL_TAGLINE,
        rows: size,
        cols: size,
        speciesCount: PROCEDURAL_SPECIES_COUNT,
        moves: routeLength + PROCEDURAL_FUEL_SLACK,
        par: routeLength,
        board,
        procedural: true,
        route,
      };
    }
  }
  throw new Error(`Unable to generate a procedural level for level ${resolvedLevel}`);
}

/**
 * Generates a deterministic procedural level for level 13 and beyond.
 *
 * Board size cycles through 8..11, the planned route length grows from
 * 14 up to 26 in steps of five levels, fuel equals the route length plus
 * two, and the board uses all six species. Every wave is non-empty and
 * grown from the frontier, so the planned route `s1..sk` captures the
 * whole board in at most `k` moves. `par` is the planned route length
 * `k`; the solver may find something shorter, so `par` is not claimed
 * optimal here.
 *
 * @param {number} level Raw level value (values below 13 clamp to 13).
 * @param {unknown} seed Raw seed value.
 * @returns {{
 *   level: number,
 *   name: string,
 *   tagline: string,
 *   rows: number,
 *   cols: number,
 *   speciesCount: 6,
 *   moves: number,
 *   par: number,
 *   board: number[][],
 *   procedural: true
 * }} Fresh procedural level config.
 */
export function generateProceduralLevel(level, seed) {
  const core = generateProceduralCore(level, seed);
  return {
    level: core.level,
    name: core.name,
    tagline: core.tagline,
    rows: core.rows,
    cols: core.cols,
    speciesCount: core.speciesCount,
    moves: core.moves,
    par: core.par,
    board: cloneGrid(core.board),
    procedural: true,
  };
}

/**
 * Returns the planned wave colour route `[s1..sk]` for a procedural
 * level. Playing these colours in order (stopping once every alien is
 * aboard) captures the whole board in at most `k` moves. Exposed for
 * verification and debugging.
 *
 * @param {number} level Raw level value (values below 13 clamp to 13).
 * @param {unknown} seed Raw seed value.
 * @returns {number[]} Fresh route array of length `par`.
 */
export function getProceduralRoute(level, seed) {
  return generateProceduralCore(level, seed).route.slice();
}

/**
 * Resolves a normalised level configuration for any level number.
 *
 * Campaign levels (1..12) return a fresh numeric board parsed from the
 * frozen catalogue and never expose shared arrays. Levels 13 and above
 * delegate to {@link generateProceduralLevel} using the provided seed.
 *
 * @param {unknown} level Raw level value; normalised with {@link normalizeLevel}.
 * @param {{ seed?: unknown }} [options] Optional procedural seed.
 * @returns {{
 *   level: number,
 *   name: string,
 *   tagline: string,
 *   rows: number,
 *   cols: number,
 *   speciesCount: number,
 *   moves: number,
 *   par: number,
 *   board: number[][],
 *   procedural: boolean
 * }} Fresh level config.
 */
export function getLevelConfig(level, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const resolvedLevel = normalizeLevel(level);
  if (isCampaignLevel(resolvedLevel)) {
    const entry = LEVELS[resolvedLevel - 1];
    return {
      level: entry.level,
      name: entry.name,
      tagline: entry.tagline,
      rows: entry.rows,
      cols: entry.cols,
      speciesCount: entry.speciesCount,
      moves: entry.moves,
      par: entry.par,
      board: parseBoard(entry.board, entry.speciesCount),
      procedural: false,
    };
  }
  return generateProceduralLevel(resolvedLevel, opts.seed);
}
