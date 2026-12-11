# 12 - Difficulty step every 30 s - Developer report

## Task
Doc v20. Architect: "the difficulty is a bit tough right now, make it so that it increases every 30 seconds".
The difficulty level now rises every 30 s: `level = floor(elapsed / 30)`, still with the 1e-9 s tolerance. The x0.9 interval
and x1.1 speed per level, the 250 ms floor and the 2.5x cap are unchanged. So the speed cap is reached at 300 s and
the interval floor at 420 s. Doc sections: 2.3 Difficulty step and Difficulty details, 3.2 `DifficultyManager`, V9, V19.
DEVELOPMENT_DOC.md was not edited. Nothing was committed.

## Plan
- The step was already a config value (`DIFFICULTY.stepSeconds`): change it from 10 to 30 and update the comments.
- Update the V9 tests and every test that assumed the old cap and floor times (140 s → 420 s).
- Re-run the pace check (V19) at 0 s, at the speed cap (300 s) and at the floor (420 s).

## Files changed
| File | Doc section |
|---|---|
| `src/core/config.ts` | 2.3: `DIFFICULTY.stepSeconds` 10 → 30; comments give the cap at level 10 / 300 s and the floor at level 14 / 420 s |
| `src/core/DifficultyManager.ts` | 2.3 Difficulty details: comments only (the code already reads `stepSeconds`) |
| `tests/DifficultyManager.test.ts` | V9: level 0 for 0-30 s (10 s and 20 s now included); 30 s = level 1, 60 s = level 2, 59.99 s still level 1; float sums reach level 1 at frame 600 (0.05 s) and by frame 1800 (60 fps); levels 0-19 at `level x 30` and `+ 29.5`; floor at 390 / 419.99 / 420 s; cap at 270 / 299.99 / 300 s (450 px/s); "far beyond" from 450 s; monotonic up to 900 s; speed fixed at spawn across the 30 s boundary |
| `tests/ScoreManager.test.ts` | Difficulty driven by `ScoreManager.time`: one step every 30 s over 450 s; level 1 exactly at frame 600 of 0.05 s |
| `tests/config.test.ts` | `stepSeconds: 30` |
| `tests/ProjectileTypes.test.ts` | Pace tests "at the cap" now start at 420 s (cap and floor both reached); was 140 s |
| `tests/HitBruteForce.test.ts` | The cap runs start at 420 s (was 140 s) |

## Tests
No tests were added; the existing V9 tests were rewritten for 30 s. The 10-minute mixed run in `ProjectileTypes.test.ts`
now covers the whole ramp up to the floor (420 s) and beyond without changes.

## Pace (2.8, V19)
40 seeds x 60 s per row, temporary file, deleted afterward:

| Start | Player | Longest empty gap (limit 2.0 s) | Slowest entry (limit 1.0 s) | Removed before entering |
|---|---|---|---|---|
| 0 s | center / edges / random | 0.000 s | 0.150 s | 0 |
| 0 s | corner (14, 14) / far corner | 0.250 s / 0.600 s | 0.133 s | 0 |
| 300 s (speed cap) | all | 0.200 s at most (far corner) | 0.067 s | 0 |
| 420 s (cap and floor) | all | 0.100 s at most (far corner) | 0.067 s | 0 |

The first 30 s of a run now use the base values (was 10 s), and the 0-60 s numbers barely change. Gaps stay far under the 2.0 s limit.

## Build/test result
- `npm test`: pass, 26 files, 648 tests.
- `npm run build`: pass (tsc with no errors, vite build OK).
- `grep phaser src/core`: no matches.
- Not checked in a browser.

## Design issues
None. Section 6 has an open question about revisiting the spawn interval after items 8-10. The slower ramp may answer it.
