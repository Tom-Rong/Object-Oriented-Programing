# 05 - Difficulty + dev stress tools - Tester report

Doc: DEVELOPMENT_DOC.md v8. Working tree on top of HEAD 3cd7d22.
Inputs: logs/05-difficulty-developer.md, logs/05-difficulty-evaluator.md (PASS).

## Verdict: **PASS**

## Commands
| Command | Result |
|---|---|
| `npm run build` | Exit 0. `tsc --noEmit` 0 errors; vite built 27 modules, one JS chunk `dist/assets/index-DPrHUqkc.js` (1,493.72 kB, 343.99 kB gzip). The >500 kB chunk is Phaser, as before |
| `npm test` | 15 files, 293 tests, all pass (1.24 s) |
| `grep -rn phaser src/core` | 2 matches, both in comments ("no Phaser" in config.ts:1, "Phaser's frame delta" in frameTime.ts:4). `grep -rnE "(import\|require).*phaser" src/core` finds 0 matches |
| `grep -c -E "FPS: \|keydown-P\|DebugTools" dist/assets/*.js` | 0 |

Tests per file: CollisionSystem 33, config 12, DifficultyManager 47, Entity 3, frameTime 3, MovementController 7,
Player 25, PlayerStun 25, Projectile 11, projectileSteps 23, Spawner 33, StunStatus 9, StunWall 22, WallSpawner 23,
wallStun 17 (total 293).

The only references left in dist/ are the inert call sites `this.debugTools=null` and `debugTools?.takeBurst()` / `debugTools?.update()`. In production `debugTools` is always null.

## Probe (scratchpad, not in repo)
I used a script with the real core classes (Player, Spawner, DifficultyManager, WallSpawner, CollisionSystem, resolveWallStun,
updateProjectiles, resolveProjectileHit, capFrameDt). It follows the 3.5 order (steps 0-6): capped dt, `elapsed += dt`, difficulty, the `dt = 0` catch-up loop, walls, then projectile move/remove and the swept hit check.
Setup: 3 seeds x 300 s, about 9000 frames each. Raw deltas are 4-64 ms, plus 5% hitches of 50-450 ms that are capped at 0.05 s. The player gets random move targets and is revived after each hit. Each seed was run twice, once without a burst and once with a simulated P burst of 100 at the first frame with elapsed >= 150 s. The two runs share the frame, movement and spawn RNG streams.

| Check | Seed 1 | Seed 2 | Seed 3 |
|---|---|---|---|
| Normal spawns in 300 s (expected about 943) | 944 | 944 | 944 |
| Speed at spawn = 180 x min(2.5, 1.1^floor((t+1e-9)/10)), errors | 0 | 0 | 0 |
| Speed changed after spawn | 0 | 0 | 0 |
| Min interval (ms) | 250 | 250 | 250 |
| Max speed (px/s) | 450 | 450 | 450 |
| Max spawns caught up in one frame | 1 | 1 | 1 |
| Hits: resolveProjectileHit vs brute-force check (400 sub-steps), no-burst run | 508 / 508 | 506 / 506 | 580 / 580 |
| Hits, burst run | 515 / 515 | 595 / 595 | 571 / 571 |
| Missed hits / false positives | 0 / 0 | 0 / 0 | 0 / 0 |
| Projectiles removed in step 5 that would have hit | 0 | 0 | 0 |
| Max alive, no burst / burst | 14 / 112 | 13 / 113 | 13 / 109 |
| All 100 burst projectiles gone by | 153.30 s | 153.21 s | 153.06 s |
| Normal spawn times identical with and without the burst | yes | yes | yes |

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | Build passes with 0 TypeScript errors |
| V2 | PASS | 293/293 tests pass. Every src/core class has tests; the new DifficultyManager.test.ts has 47 |
| V3 | PASS | No `phaser` import in src/core (only comment mentions) |
| V4-V6, V10, V11, V13 | N/A (not in scope) | Their suites still pass in `npm test` |
| V7 (regression, F5) | PASS | projectileSteps/Projectile/StunWall suites pass. Probe: every burst projectile was removed within about 3.3 s, and the alive count dropped back to normal levels (9-12 at the end) |
| V8 (regression, F3) | PASS | CollisionSystem/projectileSteps suites pass. Probe: 0 missed hits against the brute-force check over about 3,275 hits, including at 450 px/s with 50 ms frames |
| V9 | PASS | The DifficultyManager and Spawner guard suites cover every 2.3 v8 rule: base values, the 10 s steps, the floor, the cap, speed fixed at spawn, and the guard. Probe confirms the formulas end to end |
| F3 (regression) | PASS | Same as V8. No step-5 removal ever hid a hit (max speed 450 < ~690 px/s) |
| F5 (regression) | PASS | Same as V7 |
| V12 | PASS (human) | The architect confirmed the ring and the defaults play fine |
| V14 / F2 | PASS (human) | The architect played `npm run dev` and reports the fps with a P burst is fine. The production bundle has no DebugTools code |

## Missing tests
None for the doc 2.3 rules of this feature. The P burst behavior (aims at the player, does not move the Spawner timer) is in the Phaser layer, and no unit test is required. The probe confirmed that `Spawner.spawn` does not shift normal spawn timing. A cheap optional test would assert this in Spawner.test.ts (the evaluator noted this too).

## Bug list
None.
