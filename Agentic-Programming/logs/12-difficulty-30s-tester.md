# 12 - Difficulty step every 30 s - Tester report

Doc: DEVELOPMENT_DOC.md v20 (v20 row, 2.3 Difficulty step and Difficulty details, 2.8 Pace, V9, V19).
Uncommitted working tree on top of HEAD c8d6a9d.
Inputs: logs/12-difficulty-30s-developer.md, logs/12-difficulty-30s-evaluator.md (PASS).
Scope: `DIFFICULTY.stepSeconds` 10 → 30 (config.ts) and comments in DifficultyManager.ts, plus the updated tests
(DifficultyManager, ScoreManager, config, ProjectileTypes, HitBruteForce).

## Verdict: **PASS**

Everything a script can check passes. V12, V14, V18 and the looks part of V20 need a human and are **not tested**. I did not run the game in a browser.

## Commands
| Command | Result |
|---|---|
| `npm install` | Not needed (`node_modules` present) |
| `npm run build` | `tsc --noEmit` 0 errors; vite: 62 modules, `dist/assets/index-BH3M8BTY.js` 1,522.91 kB (353.61 kB gzip), built in about 5 s |
| `npm test` | 26 files, **648 tests, all pass** (run twice) |
| `phaser` imports in `src/core` | none |

## Own simulations (scratch file `diff20.ts` in the session scratchpad, run with `npx vite-node`, not in the repo)
**A. Difficulty formula (V9).** `DifficultyManager` compared with my own `level = floor((t + 1e-9) / 30)`, `max(250, 1000 × 0.9^level)`,
`min(2.5, 1.1^level)` at every 0.01 s from -5 s to 900 s: **0 mismatches**.

| Time (s) | NaN, -1, 0, 10, 20, 29.999 | 30 | 59.99 | 60 | 270 / 299.99 | 300 | 390 / 419.99 | 420 | 3600 |
|---|---|---|---|---|---|---|---|---|---|
| Interval (ms) | 1000 | 900 | 900 | 810 | 387.42 | 348.68 | 254.19 | **250** (floor) | 250 |
| Speed | 1.0x | 1.1x | 1.1x | 1.21x | 2.358x | **2.5x** (cap, 450 px/s) | 2.5x | 2.5x | 2.5x |

**B. Level 1 through `ScoreManager.time` float sums.** Level 1 starts at frame 1800 at 60 fps (time 29.9999999999996 s, counted through the
1e-9 tolerance), frame 4320 at 144 fps, frame 600 at 0.05 s and frame 900 at 30 fps. So it is always 30 s and never a frame late.

**C. Pace (V19), using the repo's `tests/paceSimulation.ts`.** The player stands still at 10 places: the center, the middle of each of the 4 edges, the 4 corners, and a random place for each spawn.
All six types and v19 Shards; dt 1/60.

| Start / length | Runs | Longest empty gap (limit 2.0 s) | Slowest entry (limit 1.0 s) | Gaps over 2 s / late entries / removed before entering | Spawned |
|---|---|---|---|---|---|
| 0 s, 60 s | 30 seeds x 10 places | 0.400 s (top-left corner) | 0.150 s | 0 / 0 / 0 | 18,900 |
| 300 s (speed cap), 60 s | 30 x 10 | 0.217 s (top-left corner) | 0.067 s | 0 / 0 / 0 | 54,300 |
| 420 s (cap and floor), 60 s | 30 x 10 | 0.117 s (top-left corner) | 0.067 s | 0 / 0 / 0 | 72,000 |
| 0 s, 480 s (whole ramp) | 6 x 10 | 0.283 s (bottom-left corner) | 0.117 s | 0 / 0 / 0 | 69,060 |

These agree with the developer (0.600 s / 0.200 s / 0.100 s) and the evaluator (0.650 s / 0.183 s / 0.083 s). Their far-corner seeds gave slightly
larger gaps than my seeds did. All results are far under the limits. No type is slower than 1.0x (unchanged; covered by the factory test).

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | 0 TypeScript errors |
| V2 | PASS | 648/648 |
| V3 / F7 | PASS | No Phaser import in `src/core` |
| V9 | PASS | Tests: level 0 for 0-30 s (incl. 10, 20, 29.999 s); 30 s = level 1; 60 s = level 2 and 59.99 s still level 1; float sums (frame 600 at 0.05 s, frame 1800 at 60 fps); levels 0-19; floor at 390, 419.99 and 420 s; cap at 270, 299.99 and 300 s; far beyond; monotonic; negative and NaN give level 0; speed fixed at spawn across the 30 s boundary. The Spawner guard tests are unchanged and pass. Sims A and B agree |
| V19 / F9 | PASS | Unit pace tests run at 0 s and 420 s. Sim C covers 0-60 s, 300 s, 420 s and the whole 0-480 s ramp, with 0 limit breaks |
| V16 / F5 / F8 | PASS | 0 projectiles removed before entering in sim C; the 10-minute mixed run now covers the whole ramp and passes |
| V17 / F3 | PASS | HitBruteForce.test.ts (cap runs moved to 420 s) passes. The top speed (450 px/s) and the frame cap are unchanged |
| V4-V8, V10, V11, V13, V15, V20 (gameplay) (regression) | PASS | Their suites pass. No other source changed |
| V12, V14 / F2, V18, V20 (looks) | NOT TESTED (needs human) | |

## Missing tests
None that block. Every v20 rule has a unit test (see V9).

## Observations (not failures)
1. **No unit pace test at 300 s.** The pace tests in `ProjectileTypes.test.ts` run at 0 s and 420 s. The window from 300 s to 420 s (speed cap reached, interval still
   349 → 254 ms) is covered only by simulations (mine: gap 0.217 s at most). Low risk (same as evaluator observation 1).
2. **"At the cap" and "0-60 s" in 2.8 Pace and V19 are now unclear** (evaluator doc gaps 1-2). With a 30 s step, 0-60 s covers only levels 0-1, so I also ran
   the whole 0-480 s ramp.
3. **The first 30 s are now the calmest part of a run.** The base values last 30 s and the cap comes at 5 minutes. Whether this feels right
   (not too easy, not a waiting game) is for the architect in V18.

## Human checklist (`npm run dev`)
- [ ] The first 30 s feel calmer but not like waiting; the steps at 30, 60, 90 s are noticeable but fair.
- [ ] Late game (5-7 minutes, cap and floor) is still playable.
- [ ] V14: a P burst still runs at about 50 fps or more.
- [ ] V12: full play-through (walk, blink, ring, K, game over, restart).

## Bug list
None.
