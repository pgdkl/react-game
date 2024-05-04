/**
 * Public API barrel for the Aliens Go Home engine.
 *
 * Re-exports every public constant and pure function from constants,
 * random, board, scoring, solver, levels, engine and storage. Shared
 * names such as STORAGE_KEY are exported exactly once.
 */

export {
  BASE_POINTS_PER_ALIEN,
  COLS,
  DEFAULT_SEED,
  FUEL_BONUS_PER_MOVE,
  MAX_MULTIPLIER,
  MAX_SPECIES,
  MIN_SPECIES,
  ROWS,
  SPECIES,
  STORAGE_KEY,
  SWARM_BONUS_PER_EXTRA,
  SWARM_MIN,
  THREE_STAR_RATIO,
  TWO_STAR_RATIO,
} from './constants.js';

export {
  deriveSeed,
  nextRandom,
  normalizeRngState,
  normalizeSeed,
  randomInt,
} from './random.js';

export {
  cloneGrid,
  computeCapture,
  countCaptured,
  initialCaptured,
  parseBoard,
} from './board.js';

export {
  fuelBonus,
  nextStreak,
  scoreCapture,
  starsForMoves,
  streakMultiplier,
} from './scoring.js';

export {
  findHintForPosition,
  greedySolution,
  solveOptimal,
} from './solver.js';

export {
  LEVELS,
  generateProceduralLevel,
  getLevelConfig,
  getProceduralRoute,
  isCampaignLevel,
  normalizeLevel,
} from './levels.js';

export {
  applyColor,
  chooseColor,
  createGame,
  createGameFromConfig,
  getHint,
  getStars,
  nextLevel,
  previewMove,
  restartLevel,
  undoMove,
} from './engine.js';

export {
  DEFAULT_PROGRESS,
  createSafeStorage,
  loadProgress,
  normalizeProgress,
  recordBestScore,
  recordResult,
  resetProgress,
  saveProgress,
} from './storage.js';
