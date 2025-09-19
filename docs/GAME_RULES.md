# Game Rules

## Theme and objective

The mothership's crew is scattered across alien worlds. Its **homing beam** is tuned to one species at a time. Charging the beam to another species pulls every reachable alien of that species safely aboard. Each charge burns one unit of fuel. Bring **every alien aboard** before the fuel reaches zero.

The game is turn-based, has no timer, and is completely deterministic. All information is visible: the board, the current beam species, the remaining fuel and the current score.

## Board and species

A board is a rectangular grid of stranded aliens. Each cell holds one alien from one of up to six species. Species are identified three ways at once — name, colour name and eye count — so they never rely on colour alone.

| Index | Id | Name | Colour name | Hex | Eyes |
| ---: | --- | --- | --- | --- | ---: |
| 0 | `zog` | Zog | Lime | `#7ef29d` | 2 |
| 1 | `blip` | Blip | Sky | `#62c7ff` | 1 |
| 2 | `zap` | Zap | Sun | `#ffd166` | 3 |
| 3 | `gloop` | Gloop | Coral | `#ff7c95` | 2 |
| 4 | `zarn` | Zarn | Grape | `#b790ff` | 1 |
| 5 | `pox` | Pox | Tangerine | `#ffa25e` | 3 |

Campaign boards range from 5×5 with 3 active species (indices 0–2) up to 10×10 with all 6 species. Procedural boards from level 13 onward are square, 8×8 to 11×11, and always use all 6 species. A board's `speciesCount` determines which species indices exist for that mission; the palette shows exactly `speciesCount` buttons.

## Homing beam and starting territory

The beam starts tuned to the species in the top-left cell `(0, 0)`, and `(0, 0)` itself is aboard. The **rescued territory** initially consists of every alien of that same species that is orthogonally connected (up, down, left, right — never diagonally) to `(0, 0)` through cells of that species. All of those aliens count as rescued before the first move.

For example, level 1 (First Contact) opens with:

```text
02211
00101
12110
02222
22010
```

The beam starts on species 0 (Zog). Only cells `(0,0)`, `(1,0)` and `(1,1)` are connected Zog cells, so the mission begins with **3 of 25** aliens aboard.

## Legal moves

Choose a species index that:

1. is a valid species for this mission (`0 <= color < speciesCount`),
2. is **different** from the current beam species, and
3. can rescue **at least one** alien — its colour must touch the rescued territory directly or through a chain of same-coloured cells.

A legal move charges the beam to the chosen species, floods the capture rule below, spends 1 fuel and updates the score.

| Rejection reason | When it happens | What the interface announces |
| --- | --- | --- |
| `'not-playing'` | Mission status is `won` or `lost` | "Moves are locked right now." |
| `'invalid-color'` | Colour is not an integer in `0..speciesCount-1` | "That beam can't be charged right now." |
| `'same-color'` | Colour equals the current beam species | "The beam is already *Name*." |
| `'no-capture'` | The species cannot reach the rescued territory | "*Name* can't reach the homing field yet." |

A rejected move never spends fuel, never changes score and returns the same engine state reference. Any overlay (start, help, levels, win, lose) or a mission that has not started locks moves before the engine is called.

## Capture flood rule

When the beam charges to species `c`, the engine starts a flood fill from **every already-rescued cell**. From those cells it walks orthogonally into any **unrescued** cell whose species is `c`; every cell it reaches becomes rescued and joins the flood frontier, so long winding chains and pockets of the same species are collected together in one move. The flood never crosses cells of any other species, so a differently coloured cell blocks the path between two otherwise connected groups.

Example: if the rescued territory touches a Sky alien, and that Sky alien is next to two more Sky aliens, which in turn border another Sky alien, all four beam aboard together. A different species sitting between two of them blocks that route.

## Fuel, winning and losing

- Each mission starts with a fixed number of fuel units (`moves`). Every legal move consumes exactly 1.
- **Win:** when a move brings the final stranded alien aboard, the mission status becomes `won` — even if that move also reduced fuel to 0. The move's capture points are awarded, then `winningBonus = movesLeft × 25` using the fuel left *after* the move, and the total is added to the score. A win on the last fuel unit therefore gets a bonus of 0. Stars are still at least 1.
- **Loss:** if a move leaves at least one alien stranded and fuel has reached 0, the status becomes `lost`. Only the capture points from that move count; there is no fuel bonus.
- Undo is available only while the mission is still `playing`. Once the win or lose dialog opens, the board and controls are locked and the player chooses Next Level, Replay Level, Try Again or Start from Level 1.

## Swarm streak

Rescuing a large group in one move builds a **swarm streak**. A move that rescues **2 or more** aliens increases the streak by 1; a move that rescues exactly 1 alien resets the streak to 0. The multiplier applied to a move depends on the streak value *after* that move:

| Move's captured count | Previous streak | New streak | Multiplier for this move |
| --- | ---: | ---: | ---: |
| 1 | any | 0 | ×1 |
| 2+ | 0 | 1 | ×2 |
| 2+ | 1 | 2 | ×3 |
| 2+ | 2 | 3 | ×4 |
| 2+ | 3 or more | 4 or more | ×5 (capped) |

The multiplier is `min(1 + streak, 5)`. It never applies to a later single-alien move, because that move resets the streak to 0 first. `maxStreak` records the best streak reached during the mission and is restored by undo.

## Scoring

For a move that captures `count` aliens with streak `streakAfter`:

```text
base       = count × 10 + max(0, count − 1) × 5
points     = round(base × min(1 + streakAfter, 5))
```

So a single alien is worth 10 points. Each additional alien in the same move adds 5 points before the multiplier. Some concrete values:

| Capture | New streak | Base | Multiplier | Points |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | 10 | ×1 | 10 |
| 2 | 1 | 25 | ×2 | 50 |
| 3 | 1 | 40 | ×2 | 80 |
| 3 | 2 (second swarm in a row) | 40 | ×3 | 120 |
| 3 | 3 (third swarm in a row) | 40 | ×4 | 160 |
| 3 | 4 (fourth swarm in a row) | 40 | ×5 | 200 |
| 5 | 2 | 70 | ×3 | 210 |

When the move wins the mission, add `movesLeft × 25` after the move's capture points. The engine records the bonus separately as `winningBonus`.

## Star rating

Stars are awarded only on a win, from the fuel left after the winning move and the mission's total starting fuel:

| Stars | Requirement |
| ---: | --- |
| ★★★ | `movesLeft >= ceil(totalMoves × 0.35)` |
| ★★ | `movesLeft >= max(1, ceil(totalMoves × 0.15))` |
| ★ | any other win |

Examples:

- Level 1 (6 fuel): 3★ at 3+ fuel left, 2★ at 1–2, 1★ at 0.
- Level 2 (7 fuel): 3★ at 3+ fuel left (`ceil(2.45) = 3`), 2★ at 2 (`max(1, ceil(1.05)) = 2`), 1★ at 0–1.
- Level 12 (17 fuel): 3★ at 6+ fuel left (`ceil(5.95) = 6`), 2★ at 3–5 (`ceil(2.55) = 3`), 1★ at 0–2.

## Worked mission: level 1 optimal line

First Contact starts with 3/25 aliens aboard, beam Zog, 6 fuel. The optimal route is Zap (2) → Blip (1) → Zog (0):

1. **Zap** rescues 9 aliens. Base `9×10 + 8×5 = 130`; streak 1 → ×2 = **260 points**. Score 260, fuel 5, 12/25 aboard.
2. **Blip** rescues 8 aliens. Base `8×10 + 7×5 = 115`; streak 2 → ×3 = **345 points**. Score 605, fuel 4, 20/25 aboard.
3. **Zog** rescues the last 5 aliens. Base `5×10 + 4×5 = 70`; streak 3 → ×4 = **280 points**. Score 885 before bonus, fuel 3, 25/25 aboard — a win.
4. Fuel bonus: `3 × 25 = 75`. Final score **960** and **3 stars** (3 fuel left meets the `ceil(6 × 0.35) = 3` threshold).

## Undo, restart and hints

- **Undo** restores the position before the last move (rescued grid, count, beam colour, fuel, score, streak, best streak, winning bonus, stats) and increments the undo counter. Multiple undos walk back step by step while playing.
- **Restart** rebuilds the mission fresh from full fuel. Procedural missions regenerate the exact same board from the stored seed.
- **Hint** asks the solver for a winning line within the remaining fuel. A feasible hint highlights the species and says which to pick; if no guaranteed win fits, it says so and suggests a greedy move anyway. Hints never cost fuel or change the board.

## Accessibility notes

- Species are always named by species name and colour name in labels and announcements; the alien faces also show 1, 2 or 3 eyes.
- The board is exposed to assistive technology as an image with a live summary: level, dimensions, rescued count and current beam species.
- Invalid moves do not silently fail: they trigger a visual flash and a polite live-region explanation.
- All controls are real buttons and every action has a keyboard equivalent. Reduced-motion preferences and `animations: false` disable decorative animation without changing rules.
