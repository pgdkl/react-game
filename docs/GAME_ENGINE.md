# Game Engine Reference

The engine lives in `src/game/` as nine dependency-free ES modules: `constants`, `random`, `board`, `scoring`, `solver`, `levels`, `engine`, `storage` and the `index` barrel. Every module is pure and defensive: inputs are never mutated, frozen inputs are supported, finite-number checks guard arithmetic, and nothing reads the clock or calls `Math.random`.

## `constants.js`

| Export | Value | Meaning |
| --- | --- | --- |
| `ROWS`, `COLS` | `9`, `9` | Documented default grid dimensions (levels set their own sizes) |
| `DEFAULT_SEED` | `2654435761` | Fallback non-zero seed |
| `STORAGE_KEY` | `'aliensGoHome.progress.v1'` | `localStorage` key for progress |
| `MAX_MULTIPLIER` | `5` | Cap for the swarm multiplier |
| `SWARM_MIN` | `2` | Minimum aliens captured to grow the streak |
| `BASE_POINTS_PER_ALIEN` | `10` | Points per captured alien before multiplier |
| `SWARM_BONUS_PER_EXTRA` | `5` | Extra points per alien beyond the first |
| `FUEL_BONUS_PER_MOVE` | `25` | Bonus points per unused fuel on a win |
| `THREE_STAR_RATIO`, `TWO_STAR_RATIO` | `0.35`, `0.15` | Star thresholds as fractions of total fuel |
| `MIN_SPECIES`, `MAX_SPECIES` | `3`, `6` | Documented species bounds |
| `SPECIES` | deeply frozen 6-entry array | Roster; array index is the colour id |

Each `SPECIES` entry is `{ id, name, colorName, hex, dark, accent, eyes }` in index order: `zog` Zog Lime `#7ef29d` / dark `#17683a` / accent `#dcffe8` / 2 eyes; `blip` Blip Sky `#62c7ff` / `#145a94` / `#e0f5ff` / 1; `zap` Zap Sun `#ffd166` / `#966006` / `#fff5d6` / 3; `gloop` Gloop Coral `#ff7c95` / `#9e2142` / `#ffe2e9` / 2; `zarn` Zarn Grape `#b790ff` / `#52279c` / `#eee3ff` / 1; `pox` Pox Tangerine `#ffa25e` / `#9d470d` / `#ffe9d6` / 3.

## `random.js`

- `normalizeRngState(value)` → uint32 (`value >>> 0` for finite numbers, otherwise `0`).
- `nextRandom(state)` → `{ value, state }`. LCG: `next = (state * 1664525 + 1013904223) >>> 0`, `value = next / 4294967296`, returned `state = next`. Non-finite state is normalised to 0 first.
- `randomInt(state, max)` → `{ value, state }`. Draws `floor(value * floor(max))` after one LCG step, clamped below `max`; non-finite or `<= 0` bounds return `{ value: 0, state: normalisedState }` without advancing.
- `normalizeSeed(seed, fallback = DEFAULT_SEED)` → non-zero uint32. Finite numbers use `Math.abs(Math.trunc(seed)) >>> 0`; non-empty strings use FNV-1a over UTF-16 code units (`2166136261`, prime `16777619`); zero or unusable candidates fall back to the normalised fallback, then `DEFAULT_SEED`.
- `deriveSeed(...parts)` → non-zero uint32. Stringifies parts, joins with `|`, hashes with FNV-1a under a distinct offset (`(2166136261 ^ 0x9e3779b9) >>> 0`), avalanches with a Murmur3-style 32-bit finaliser and substitutes `DEFAULT_SEED` for zero. Used for procedural boards and `nextLevel`.

## `board.js`

- `cloneGrid(grid)` → fresh outer array with row slices (non-array input → `[]`).
- `parseBoard(input, speciesCount)` → fresh `number[][]`. Accepts row strings of digits (`'0102'`) or arrays of single-digit strings/numbers. Throws `RangeError` for an invalid `speciesCount` (must be a positive integer) or invalid/out-of-range cells, and `TypeError` for non-array, empty, non-array/non-string or ragged rows.
- `initialCaptured(board)` → fresh `boolean[][]`. Orthogonal connected component of same-coloured cells containing `(0, 0)`. Handles empty/malformed boards defensively.
- `computeCapture(board, captured, color)` → `{ captured, cells, count }`. Invalid colour (non-integer or negative) returns a cloned grid and `{ cells: [], count: 0 }`. Otherwise a BFS seeded with every currently captured cell expands orthogonally into uncaptured cells equal to `color`; newly captured cells are sorted row-major in `cells`, `count = cells.length`. Other colours act as walls.
- `countCaptured(captured)` → number of truthy cells.

## `scoring.js`

- `streakMultiplier(streak)` → `min(1 + max(0, floor(finite streak or 0)), 5)`.
- `nextStreak(prevStreak, capturedCount)` → `capturedCount >= 2 ? max(0, floor(prevStreak or 0)) + 1 : 0`.
- `scoreCapture(count, streakAfter = 0)` → 0 for non-finite/non-positive counts; otherwise `Math.round((count * 10 + Math.max(0, count - 1) * 5) * streakMultiplier(streakAfter))`.
- `fuelBonus(movesLeft)` → `max(0, floor(finite movesLeft or 0)) * 25`.
- `starsForMoves(movesLeft, totalMoves)` → 1 for non-finite/`<= 0` totals; compares floored remaining fuel against `ceil(total * 0.35)` (3 stars) and `max(1, ceil(total * 0.15))` (2 stars), clamped to 1–3.

## `solver.js`

The solver first condenses the board into orthogonally connected monochromatic components, holding captured territory as a BigInt bitmask over cells. Component adjacency (`adjMask`) and precomputed component masks reproduce `computeCapture` exactly on every reachable position without re-flooding the grid.

- Move generation considers only **productive** moves: a colour different from the beam's component index that captures at least one cell. Ignoring unproductive colour switches keeps optimal search complete.
- Moves are ordered by descending immediate capture count, ties broken by ascending colour index (the model's colour list is sorted ascending).
- `solveOptimal(board, captured, beamColor, { maxDepth = rows*cols, maxNodes = 200000 } = {})` → `{ solution, moves, optimal: true, nodes }` or `null`. Uses iterative-deepening DFS (IDA*) starting at the admissible lower bound of distinct colours among uncaptured cells. Each depth iteration has its own transposition table keyed by `(mask << keyShift) | (beamIndex + 1)` and prunes when a state was already searched with at least as much remaining depth. `solution` is a colour sequence; already-complete boards return `{ solution: [], moves: 0, optimal: true, nodes: 0 }`. Running out of depth or node budget returns `null`, so a non-null result is always proven optimal for the returned length.
- `greedySolution(board, captured, beamColor)` → `{ solution, moves }`. Repeatedly picks the productive colour with the largest immediate gain (ties: lowest colour index); guards against looping and returns `{ solution: [], moves: 0 }` for an already-complete board. Always completes because every frontier colour yields at least one capture.
- `findHintForPosition(board, captured, beamColor, { movesLeft, maxNodes = 150000 } = {})` → `{ color, solution, moves, feasible, optimal }` or `null` when every cell is captured. With finite `movesLeft > 0` it first calls `solveOptimal` with `maxDepth = min(floor(movesLeft), rows*cols)`; a non-empty solution returns `{ color: solution[0], solution, moves, feasible: true, optimal: true }`. Otherwise it falls back to `greedySolution` with `feasible = !finite(movesLeft) || greedy.moves <= movesLeft`, `optimal: false`, and `color = greedy.solution[0] ?? null`.

## `levels.js`

- `LEVELS` — deeply frozen array of 12 campaign entries `{ level, name, tagline, rows, cols, speciesCount, moves, par, board }`, where `board` is an array of digit strings. Par values are proven optima; see [LEVELS_AND_SCORING.md](LEVELS_AND_SCORING.md) for the table.
- `isCampaignLevel(level)` → true only for integers 1–12. `normalizeLevel(level)` → `Math.floor(level)` for finite numbers `>= 1`, otherwise `1`.
- `generateProceduralLevel(level, seed)` → fresh config `{ level, name, tagline, rows, cols, speciesCount: 6, moves, par, board: number[][], procedural: true }` for levels clamped to `>= 13`. Size `8 + ((level - 13) % 4)` (8–11); planned route length `k = min(26, 14 + floor((level - 13) / 5))`; `moves = k + 2`; `par = k`. Names cycle `Drift Belt`, `Nova Reach`, `Comet Cluster`, `Pulsar Fields`, `Star Harbor`, `Galaxy Gate` with the suffix `level - 12`; tagline is `"Endless Expedition"`.
- **Generation:** `baseSeed = deriveSeed('procedural', level, normalizeSeed(seed ?? 0))`; up to 1,024 deterministic attempts (later attempts mix in the attempt index). Wave 0 is cell `(0, 0)`; waves 1..k grow from the frontier of unassigned cells. Each non-final wave targets `round(remaining / wavesLeft) + jitter` with jitter in −2..+2, clamped to `1..remaining - (wavesLeft - 1)`; the final wave absorbs the rest. Cells are popped at random from the frontier; every wave must be non-empty and every cell assigned. Wave colours `s0..sk` satisfy `s0` random and `s(i) = (s(i-1) + 1 + roll) % 6` with `roll ∈ 0..4`, so consecutive colours differ. The board is painted by wave colour. The planned route `[s1..sk]` is verified with `routeCapturesBoard` (each step productive, all cells captured by the end); the first valid attempt is returned.
- `getProceduralRoute(level, seed)` → fresh copy of the planned route `[s1..sk]` (length `k`).
- `getLevelConfig(level, { seed } = {})` → fresh normalised config. Campaign levels return parsed numeric `board` arrays from the frozen catalogue (ignoring `seed`); procedural levels delegate to `generateProceduralLevel`. Invalid levels clamp to 1.

## `engine.js`

Engine state (plain serialisable object):

```js
{
  level, levelName, tagline, rows, cols, speciesCount,
  board,                    // number[][] (stable reference through moves)
  captured,                 // boolean[][]
  capturedCount, totalAliens,
  beamColor,
  moves, movesLeft,
  score, status,            // 'playing' | 'won' | 'lost'
  streak, maxStreak, winningBonus,
  history,                  // undo snapshots
  seed, rngState, procedural,
  stats: { moves, aliens, undos, maxCapture, maxStreak },
  lastEvents                // events from the most recent action
}
```

- `createGameFromConfig(config, { level = 1, seed } = {})` builds a fresh state from `{ board, moves?, speciesCount?, name?, levelName?, tagline?, procedural? }`. `board` is required and parsed with `parseBoard`; `speciesCount` defaults to `max colour + 1` and must be an integer 1–6; `moves` defaults to `rows * cols` and must be a positive integer; the display name prefers `config.name`, then `config.levelName`, then `Level ${level}`. `normalizeSeed(seed ?? level)` seeds `seed` and `rngState`. Initial `captured` comes from `initialCaptured(board)`; `status` is `'playing'`; score, streak, bonus, history and stats start empty/zero.
- `createGame({ level = 1, seed, config } = {})` — with `config`, delegates to `createGameFromConfig(config, { level, seed })`; otherwise resolves `getLevelConfig(level, { seed: normalizeSeed(seed ?? level) })` and builds from it.
- `chooseColor(state, color)` → `{ state, moved: false, reason }` on rejection (`'not-playing'`, `'invalid-color'`, `'same-color'`, `'no-capture'`, checked in that order; the returned state is the same reference) or `{ state: newState, moved: true }`. On a valid move it pushes an undo snapshot `{ captured, capturedCount, beamColor, movesLeft, score, streak, maxStreak, winningBonus, stats, lastEvents }` (old objects are never mutated), restores-on-flood, updates `beamColor`, decrements `movesLeft`, computes `newStreak` and `points`, updates `score`, `streak`, `maxStreak`, and `stats` (`moves + 1`, `aliens + count`, `maxCapture`, `maxStreak`, `undos` unchanged), and writes a fresh `lastEvents` array:
  - always `{ type: 'beam', color, cells, count, points, multiplier, streak }` where `multiplier = streakMultiplier(newStreak)`;
  - on win (captured count equals `totalAliens`): adds `bonus = fuelBonus(movesLeft)` to score, sets `winningBonus = bonus`, status `'won'`, and appends `{ type: 'bonus', amount }` and `{ type: 'won', level, score, movesLeft, stars, capturedCount, totalAliens }`;
  - on loss (not won and `movesLeft <= 0`): status `'lost'` and `{ type: 'lost', level, score, capturedCount, totalAliens }`;
  - otherwise status stays `'playing'`.
- `undoMove(state)` → `{ state, undone: true }` or `{ state, undone: false, reason }` (`'not-playing'`, `'no-history'`). Pops the last snapshot, restores its fields (including `maxStreak` and `winningBonus`), sets status `'playing'`, increments `stats.undos`, slices history and sets `lastEvents` to `[{ type: 'undo', beamColor, movesLeft, score }]`.
- `restartLevel(state, { seed, config } = {})` → `createGame({ level: state.level, seed: seed ?? state.seed, config })`.
- `nextLevel(state, { seed } = {})` → `createGame({ level: state.level + 1, seed: seed ?? deriveSeed('next', state.seed, state.level + 1) })`.
- `getHint(state, { maxNodes } = {})` → `null` unless status is `'playing'` with aliens still stranded; otherwise `findHintForPosition(state.board, state.captured, state.beamColor, { movesLeft: state.movesLeft, maxNodes })`.
- `previewMove(state, color)` → `{ count, cells }`; zero/empty when not playing, invalid, the current beam colour or unreachable. Purely informational.
- `getStars(state)` → 0 unless status is `'won'`, else `starsForMoves(state.movesLeft, state.moves)`.
- `applyColor(state, color)` → `chooseColor(state, color).state` (same reference on rejection).

## `storage.js`

`STORAGE_KEY` is re-exported (`'aliensGoHome.progress.v1'`). `DEFAULT_PROGRESS` is frozen: `{ bestScore: 0, highestLevel: 1, lastPlayedLevel: 1, gamesWon: 0, totalAliensRescued: 0, starsByLevel: {} }`.

- `createSafeStorage(storage)` → `{ get(key), set(key, value), remove(key) }` wrapping any storage-like object (even `undefined` or throwing methods) in `try/catch`: `get` returns a string or `null`, `set`/`remove` return booleans and never throw.
- `normalizeProgress(value)` → fresh sanitised record: counters (`bestScore`, `gamesWon`, `totalAliensRescued`) become non-negative floored integers; `highestLevel` and `lastPlayedLevel` become floored integers clamped to `1..9999`; `starsByLevel` keeps only own canonical positive integer keys `1..9999` with integer values `1..3`; extra keys are dropped.
- `loadProgress(storage)` parses JSON under `STORAGE_KEY` and normalises it; missing, corrupt, non-object or throwing storage yields fresh defaults. Accepts raw storage-like objects or safe-storage facades.
- `saveProgress(storage, progress)` normalises, serialises, writes best-effort and returns the normalised record.
- `recordBestScore(storage, score)` loads, floors a finite non-negative score and updates `bestScore` only when strictly higher, then saves; returns the resulting progress. Never throws.
- `recordResult(storage, { level, score, won, stars = 0, aliensRescued = 0 } = {})` loads, raises `bestScore` if the floored score is higher, and:
  - on a win: `gamesWon += 1`, `highestLevel = min(9999, max(highestLevel, level + 1))`, `lastPlayedLevel = min(9999, level + 1)`, and `starsByLevel[level]` only rises (clamped to 0–3, skipped when 0);
  - on a loss: `lastPlayedLevel = min(9999, level)` and no other progression changes;
  - in both cases adds the non-negative floored `aliensRescued` to `totalAliensRescued`; saves and returns the record; never throws.
- `resetProgress(storage)` removes `STORAGE_KEY` best-effort and returns fresh defaults.

## Barrel and guarantees

`src/game/index.js` re-exports every public constant and function (including `normalizeRngState`, `cloneGrid`, `generateProceduralLevel`, `getProceduralRoute`, `applyColor`, `createSafeStorage`), with `STORAGE_KEY` exported once. Immutability and determinism are enforced by tests: attempts to mutate frozen inputs throw, successful moves keep `state.board` stable by reference, and identical inputs always produce identical states, events and hints.
