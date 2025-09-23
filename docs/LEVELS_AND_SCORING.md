# Levels and Scoring

This reference lists the 12 campaign missions, explains how procedural expeditions are generated, and documents every scoring and star formula with worked values.

## Campaign levels

The catalogue is the frozen `LEVELS` array in `src/game/levels.js`. `par` is the **proven optimal** move count: the test suite asserts `solveOptimal(board, initialCaptured(board), board[0][0]).moves === par` for every campaign level. `moves` is the mission's starting fuel and equals `par + slack`.

| Level | Name | Board | Species | Par (optimal) | Fuel (`moves`) | Slack |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 1 | First Contact | 5×5 | 3 | 3 | 6 | 3 |
| 2 | Moonbeam | 6×6 | 3 | 4 | 7 | 3 |
| 3 | Asteroid Alley | 6×6 | 4 | 5 | 8 | 3 |
| 4 | Cryo Pods | 7×7 | 4 | 7 | 10 | 3 |
| 5 | Nebula Drift | 8×8 | 4 | 8 | 11 | 3 |
| 6 | Comet Tail | 8×8 | 5 | 9 | 11 | 2 |
| 7 | Star Nursery | 9×9 | 5 | 10 | 12 | 2 |
| 8 | Wormhole Run | 9×9 | 5 | 11 | 13 | 2 |
| 9 | Galactic Core | 9×9 | 6 | 12 | 14 | 2 |
| 10 | Void Garden | 10×10 | 6 | 14 | 16 | 2 |
| 11 | Gravity Well | 10×10 | 6 | 15 | 16 | 1 |
| 12 | Homebound | 10×10 | 6 | 16 | 17 | 1 |

Each mission also has a short tagline displayed in the HUD (for example level 1: "Charge the beam and bring the first scattered scouts aboard."). Boards are stored as arrays of digit strings; digit `d` is species index `d`. Species indices `0..speciesCount-1` are active (so levels 1–2 use Zog/Blip/Zap, levels 3–5 add Gloop, levels 6–8 add Zarn, and levels 9–12 use all six).

Fuel slack narrows deliberately: 3 spare moves through level 5, 2 through level 10, then 1 for Gravity Well and Homebound. Even the tightest campaign mission leaves enough fuel for one recovery mistake or a run at the 3-star threshold.

## What "par" means

- **Campaign levels:** `par` is exact. `solveOptimal` exhausts every shorter depth before returning, so a result of `par` proves no solution exists in fewer moves.
- **Procedural levels:** `par` is the **planned route length** `k`, not a claim of optimality. The generated board is constructed so a known colour sequence of length `k` clears it; the solver may find a shorter line. For example level 13 with seed 1 has `par = 14` while the solver finds an 11-move optimal line.

## Procedural levels (13 and beyond)

Defined by `generateProceduralLevel(level, seed)` and `proceduralRouteLength` in `src/game/levels.js`:

- **Level number:** raw values below 13 are clamped to 13; fractional values are floored first.
- **Board size:** `size = 8 + ((level - 13) % 4)`, cycling 8, 9, 10, 11 (rows = cols = size).
- **Species:** always `6`.
- **Planned route length:** `k = min(26, 14 + floor((level - 13) / 5))`. It is 14 for levels 13–17, 15 for 18–22, and so on, reaching the cap of 26 at level 73.
- **Fuel:** `moves = k + 2` (two spare moves). **Par:** `par = k`.
- **Name:** `PROCEDURAL_NAMES[(level - 13) % 6] + ' ' + (level - 12)`, cycling Drift Belt, Nova Reach, Comet Cluster, Pulsar Fields, Star Harbor and Galaxy Gate with a unique expedition number. **Tagline:** `Endless Expedition`.
- **Seeding:** `deriveSeed('procedural', level, normalizeSeed(seed ?? 0))`. The same `(level, seed)` always yields the same board and route; different seeds generally produce different boards.

| Level | Name | Board | Par / route length | Fuel |
| ---: | --- | --- | ---: | ---: |
| 13 | Drift Belt 1 | 8×8 | 14 | 16 |
| 14 | Nova Reach 2 | 9×9 | 14 | 16 |
| 15 | Comet Cluster 3 | 10×10 | 14 | 16 |
| 16 | Pulsar Fields 4 | 11×11 | 14 | 16 |
| 17 | Star Harbor 5 | 8×8 | 14 | 16 |
| 18 | Galaxy Gate 6 | 9×9 | 15 | 17 |
| 19 | Drift Belt 7 | 10×10 | 15 | 17 |
| 23 | Star Harbor 11 | 10×10 | 16 | 18 |
| 73 | Drift Belt 61 | 8×8 | 26 | 28 |

### Wave-growth generation

1. Wave 0 is the single top-left cell `(0, 0)`. Cells enter a frontier when orthogonally adjacent to an assigned cell.
2. For waves `1..k`, the generator pops random frontier cells until the wave target is met. For non-final waves the target is `round(remaining / wavesLeft) + jitter`, where `jitter` is drawn from −2..+2 and the result is clamped to `1..remaining - (wavesLeft - 1)` so every remaining wave can be non-empty. The final wave takes every remaining cell. Every wave is non-empty and every cell belongs to a wave.
3. One colour is chosen per wave: `s0` randomly from all six; each next colour is `(previous + 1 + roll) % 6` with `roll` drawn from 0..4, so consecutive wave colours always differ. Each cell receives its wave's colour.
4. The planned route is `[s1, s2, …, sk]`. It is verified step by step: the colour differs from the beam colour, captures at least one alien, and after the final step every cell is aboard. If a random colouring fails, the next deterministic attempt (attempt counter mixed into the seed) is tried, up to 1,024 attempts.

Because each wave is painted a single colour and consecutive wave colours differ, charging `s1..sk` in order sweeps the board inward from the top-left, guaranteeing a win in at most `k` productive moves. The expected covered frontier grows roughly one wave per move, while the fixed +2 fuel slack gives the player room to deviate.

## Swarm streak and capture points

Every move is scored with the streak value **after** the move:

```text
nextStreak  = capturedCount >= 2 ? prevStreak + 1 : 0
multiplier  = min(1 + nextStreak, 5)
base        = capturedCount * 10 + max(0, capturedCount - 1) * 5
points      = round(base * multiplier)
```

| Captured | Example new streak | Base points | Multiplier | Move points |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0 (always resets) | 10 | ×1 | 10 |
| 2 | 1 (first swarm) | 25 | ×2 | 50 |
| 2 | 3 (third consecutive swarm) | 25 | ×4 | 100 |
| 3 | 1 | 40 | ×2 | 80 |
| 3 | 2 | 40 | ×3 | 120 |
| 3 | 3 | 40 | ×4 | 160 |
| 4 | 4 or higher (capped) | 55 | ×5 | 275 |
| 5 | 1 | 70 | ×2 | 140 |

Note that the streak only grows on moves that rescue at least two aliens. A single rescue always zeroes the streak and scores 10 points, even if the previous streak was large. Five consecutive swarms of 3 aliens score 80 + 120 + 160 + 200 + 200 = 760 points.

## Fuel bonus and stars

When the final alien beams aboard:

```text
winningBonus = movesLeft_after_move * 25
finalScore   = scoreBeforeBonus + winningBonus
```

A last-fuel win is still a win; its bonus is simply 0.

Stars use the fuel remaining after the winning move (`movesLeft`) against the mission's starting fuel (`totalMoves = moves`):

| Stars | Formula |
| ---: | --- |
| ★★★ | `movesLeft >= ceil(totalMoves × 0.35)` |
| ★★ | `movesLeft >= max(1, ceil(totalMoves × 0.15))` |
| ★ | any other win (including 0 fuel left) |

| Mission fuel | 3★ needs | 2★ needs | Example levels |
| ---: | ---: | ---: | --- |
| 6 | 3 left | 1 left | Level 1 |
| 7 | 3 left | 2 left | Level 2 |
| 8 | 3 left | 2 left | Level 3 |
| 10 | 4 left | 2 left | Level 4 |
| 11 | 4 left | 2 left | Levels 5–6 |
| 12 | 5 left | 2 left | Level 7 |
| 13 | 5 left | 2 left | Level 8 |
| 14 | 5 left | 3 left | Level 9 |
| 16 | 6 left | 3 left | Levels 10–11, procedural 13–17 |
| 17 | 6 left | 3 left | Level 12, procedural 18–22 |

A loss earns no stars and no fuel bonus, and never reduces previously saved stars.

## Worked example

Level 1 (First Contact), optimal route Zap → Blip → Zog from the initial 3/25 aboard, 6 fuel, beam Zog:

| Move | Capture | Base | Streak after | Multiplier | Points | Score | Fuel left |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Start | — | — | 0 | ×1 | — | 0 | 6 |
| Charge Zap | 9 | 130 | 1 | ×2 | 260 | 260 | 5 |
| Charge Blip | 8 | 115 | 2 | ×3 | 345 | 605 | 4 |
| Charge Zog (win) | 5 | 70 | 3 | ×4 | 280 | 885 | 3 |
| Fuel bonus | — | — | — | — | 75 | **960** | 3 |

Three fuel remains, meeting the 3-star threshold of `ceil(6 × 0.35) = 3`, so the result is **960 points, ★★★**.

## Strategy tips

- **Prefer swarms of two or more** whenever they do not cost a move you cannot spare; the multiplier compounds across consecutive multi-rescues, while a single rescue breaks the chain.
- **Read the palette previews.** Every species button shows `+N` for the aliens that charge would rescue before you commit.
- **Respect the fuel bonus.** Each unused fuel unit is worth 25 points — often more than a greedy detour for a small swarm. Finishing at par on level 12 (16 moves of 17 fuel) yields only a 25-point bonus; finishing in 11 moves yields 150.
- **Chase 3-star thresholds deliberately.** Using the star table above, decide how many extra moves you can spend.
- **Use hints as a solver readout.** While playing, Hint either proves a winning line within the fuel left (`optimal: true`) or warns that no guaranteed win fits and offers a greedy fallback.
- **Undo is free for score experiments.** Undo restores fuel, score, streak and stats, so you can back out a weak single rescue that broke your swarm chain.
- **On procedural levels** the nominal par is only the planned wave route. The solver frequently finds shorter lines, so 3-star runs may be more attainable than the par number suggests.
