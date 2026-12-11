# 12 - Difficulty step every 30 s - Evaluator report

Doc: DEVELOPMENT_DOC.md v20 (v20 row, 2.3 Difficulty step and Difficulty details, V9; V19 / 2.8 Pace for the pace check).
Diff base: HEAD c8d6a9d (uncommitted working tree). Developer log: logs/12-difficulty-30s-developer.md.
The uncommitted doc diff is the architect's v20 text, plus the confirmation of the v18 (400 px) and v19 (12 px) defaults (expected).

## Verdict: **PASS**

The code follows the v20 rule. There are no failures; a few notes and doc gaps follow.

I read the diff, ran the tests and the build, called `DifficultyManager` directly at the boundaries, and ran my own pace
simulation (scratch files in the system temp folder, run with `npx vite-node`). I did not run the game in a browser.

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only `DIFFICULTY.stepSeconds` 10 → 30 (config.ts:70) and comments (config.ts:66-75, DifficultyManager.ts:7, :23). No other source changed. Tests updated: DifficultyManager, ScoreManager, config, ProjectileTypes, HitBruteForce |
| SRP / ISP / signatures | PASS | `DifficultyManager` is still pure and stateless with `spawnInterval(elapsed)` and `speedMultiplier(elapsed)` (3.2, 3.3). No interface changed |
| Rule: step (2.3 v20) | PASS | DifficultyManager.ts:24-27: `level = floor((elapsed + 1e-9) / 30)`, level 0 for negative, NaN and 0-30 s. ×0.9 interval, ×1.1 speed, 250 ms floor and 2.5x cap unchanged (config.ts) |
| Boundary values (checked directly) | PASS | 0 / 10 / 20 / 29.999 s: 1000 ms, 1.0x. 30 s: 900 ms, 1.1x. 59.99 s: level 1. 60 s: 810 ms, 1.21x. 299.99 s: 2.358x (424.4 px/s). **300 s: 2.5x = 450 px/s (speed cap)**. 419.99 s: 254.19 ms. **420 s: 250 ms (floor)**. 600 and 3600 s: 250 ms, 2.5x. A float sum of 1/60 s frames reaches level 1 at frame 1800 (sum 29.9999999999996 s, counted through the 1e-9 tolerance) |
| Unchanged rules | PASS | Speed fixed at spawn, new interval at the next check, Spawner guard; the frame cap and F3 (450 px/s max) are unchanged |
| F1-F6, F8 | PASS | No new code paths. Sim at every start time: 0 stationary frames, 0 projectiles removed before entering, all removed eventually |
| Hits (F3, V17) | PASS | Brute-force probes on split and first Shard frames in my sim: 304,313 (from 300 s) and 378,892 (from 420 s) comparisons, 0 mismatches. HitBruteForce.test.ts cap runs moved to 420 s |
| Architecture (V3) | PASS | `grep -r phaser src/core`: no matches |
| Pace (V19) | PASS | See below. Longest gap 0.650 s (limit 2.0 s), slowest entry 0.150 s (limit 1.0 s) |
| Tests (V9) | PASS | DifficultyManager.test.ts covers level 0 for 0-30 s, 30/60 s steps, 59.99 s, float sums, levels 0-19, floor at 390/419.99/420 s, cap at 270/299.99/300 s, monotonic to 900 s, and speed fixed at spawn across 30 s. ScoreManager test: one step every 30 s. config test: `stepSeconds: 30` |
| Tests run / build | PASS | `npm test`: 26 files, 648 tests pass. `npm run build`: tsc 0 errors, vite build OK |

## Pace simulation (V19)
40 seeds × 60 s per row, dt 1/60, still player, real-shape arena overlap, all six types with v19 Shards, steps 5, 5b and 6b each frame.

| Player | 0-60 s: longest gap / slowest entry | From 300 s (speed cap): gap / entry | From 420 s (cap and floor): gap / entry |
|---|---|---|---|
| center (640, 400) | 0.000 s / 0.133 s | 0.000 s / 0.067 s | 0.000 s / 0.067 s |
| top edge (640, 14) | 0.000 s / 0.150 s | 0.000 s / 0.067 s | 0.000 s / 0.067 s |
| left edge (14, 400) | 0.000 s / 0.100 s | 0.000 s / 0.050 s | 0.000 s / 0.050 s |
| corner (14, 14) | 0.200 s / 0.133 s | 0.150 s / 0.067 s | 0.050 s / 0.067 s |
| far corner (1266, 786) | 0.650 s / 0.133 s | 0.183 s / 0.067 s | 0.083 s / 0.067 s |
| random place per spawn | 0.000 s / 0.133 s | 0.000 s / 0.067 s | 0.000 s / 0.067 s |

0 projectiles were removed before entering in any row. These match the developer's figures (0.600 s / 0.150 s at 0 s, 0.200 s at
300 s, 0.100 s at 420 s). The 0-60 s window now has 30 s at level 0 and 30 s at level 1 (was levels 0-5), so it is the slowest
part of a run, and it is still far under the limits.

| Type | Speed at level 0 / at the cap | Avg / max time inside the arena (0-60 s and 300 s rows) |
|---|---|---|
| Bolt | 180 / 450 px/s | 2.84 s / 8.37 s |
| Lance | 270 / 675 px/s | 2.04 s / 5.90 s |
| Wave | 216 / 540 px/s | 2.55 s / 7.07 s |
| Crescent | 198 / 495 px/s | 5.29 s / 14.87 s (there and back) |
| Seeker star | 180 / 450 px/s | 2.89 s / 8.73 s |
| Splitter | 180 / 450 px/s | 1.48 s / 7.17 s (unsplit ones) |
| Shard | 216 / 540 px/s | 1.59 s / 6.07 s |

The averages are a little higher than in the v19 review because the 0-60 s part now spends more time at base speed. No type is below 1.0x.

## FAIL items
None.

## Observations (not failures)
1. **No unit pace test at 300 s.** The pace tests in ProjectileTypes.test.ts run at 0 s and 420 s (cap and floor). The 300-420 s range
   (speed cap reached, interval still 387 → 254 ms) is covered only by my simulation and the developer's temporary run. Gaps there
   are at most 0.183 s, so the risk is low.
2. **The early game changes the most.** The first 30 s use base values (was 10 s), and the speed cap now comes at 5 minutes. V18
   (feel) is for the architect: the first 30 s are the slowest part of a run (gap 0.650 s, still far under 2.0 s).
3. The ring check (15 s) and the item 10 notes from the v19 review are unchanged. The 2.4 "One at a time" row is now up to date.

## Doc gaps
1. **"At the cap" in 2.8 Pace and V19** no longer names one time. The speed cap comes at 300 s and the interval floor at 420 s, and
   the doc does not say which one the pace check should use (I checked both).
2. **"0-60 s" in 2.8 Pace and V19** now covers only levels 0-1. The doc could name a window that covers the whole ramp (0-420 s),
   or say that 0-60 s is enough.
3. **Section 6** still lists "revisit ... the spawn interval" as open; v20 may answer it, but the doc does not say so.
