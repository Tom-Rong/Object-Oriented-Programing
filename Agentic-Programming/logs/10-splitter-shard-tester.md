# 10 - Splitter and Shard - Tester report

Doc: DEVELOPMENT_DOC.md v18 (2.8 types table, Path rule, Split details v17/v18, Hit shapes; 2.9 Splitter and Shard row; 3.1 `ISplitting`;
3.5 step 6b; section 5 item 10; 4.3).
Uncommitted working tree on top of HEAD eecdd38 (the DEVELOPMENT_DOC.md changes are the architect's v17/v18 text, as expected).
Inputs: logs/10-splitter-shard-developer.md (incl. the v18 follow-up), logs/10-splitter-shard-evaluator.md (PASS, incl. v18 re-evaluation).
Scope: `Splitter`, `Shard`, `ISplitting`, `splitProjectiles` (step 6b), the sixth launchable type, drawings in both skins, and the two
extra item 10 tests (unique `kind`, brute-force hits over turn and split frames).

## Verdict: **PASS**

Everything a script can check passes, including the v18 rule (split once 400 px have been flown from the start, only with the center inside).
V12, V14, V18 and the looks part of V20 need a human and are **not tested** (checklist below). I did not run the game in a browser.

## Commands
| Command | Result |
|---|---|
| `npm install` | Not needed (`node_modules` present) |
| `npm run build` | `tsc --noEmit` 0 errors; vite: 62 modules, `dist/assets/index-CCeuP_63.js` 1,522.57 kB (353.50 kB gzip), built in 5.8 s. Only the usual large-chunk size notice |
| `npm test` | 26 files, **632 tests, all pass** (15.1 s). `Splitter.test.ts` 22; `HitBruteForce.test.ts` 1; `ProjectileTypes.test.ts` 106; `ProjectileFactory.test.ts` 15; `TurningProjectiles.test.ts` 31 |
| Search for `phaser` in `src/core` | 2 matches, both in comments (`config.ts:1` "no Phaser", `frameTime.ts:4` "Phaser's frame delta"); no import |

## Own simulations (scratch files in the session scratchpad, run with `npx vite-node`, not in the repo)
Real `Spawner` + `ProjectileFactory` (all six types), frame order 5, 5b, 6, 6b, remove as in GameScene. 30 seeds x 60 s, dt 1/60 s with 10% frames at
0.05 s; every third seed at the cap (2.5x, 250 ms interval), others at random 1.0x-2.5x and 600 ms. My own bookkeeping of the distance flown
(from positions, not from the Splitter's counter). Every Splitter and Shard move was compared with an exact closest-approach check
(two straight moves, circles); on each split frame and each Shard's first moving frame, 20 extra probe players (clamped to the arena) were added.

| Measure | A: wandering player | B: still player in a corner (14,14) / (1266,786) |
|---|---|---|
| Frames | 108,000 | 108,000 |
| Splitters spawned / split / removed unsplit | 902 / 891 / 0 (11 still alive at run end) | 913 / 639 / 258 (71% split, matches the 72% in the dev and evaluator logs) |
| Shards created | 1,782 (exactly 2 per split) | 1,278 |
| Split before 400 px flown / later than one frame / outside the arena / twice | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| Due with center inside but not split | 0 | 0 |
| Largest overshoot past 400 px | 20.0 px (one 0.05 s frame at 400 px/s, allowed: "end of that frame") | 20.0 px |
| Shard checks: at the Splitter center, 90 degrees, opposite, order [left, right], speed 1.2 x 180 x spawn multiplier, `lastMove` zero, no split/turn methods, own position copy | 0 errors | 0 errors |
| Hit comparisons (Splitter and Shard) / hits / mismatches | 216,277 / 16,792 / **0** | 174,603 / 16,622 / **0** |
| Frames where a projectile did not move | 0 | 0 |
| Removed while not fully outside + 20 px / removed without ever entering | 0 / 0 | 0 / 0 |
| Most alive at once | 18 | 17 |

Note: my first run of B showed "mismatches" because some probe players were placed outside the arena and `Player` clamps its position.
That was a bug in my sim, not in the game; with the probes clamped to the arena there are 0 mismatches.

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | 0 TypeScript errors, vite build OK |
| V2 | PASS | 632/632. New core classes `Splitter`, `Shard` and `splitProjectiles` have tests (`tests/Splitter.test.ts`, `tests/HitBruteForce.test.ts`) |
| V3 / F7 | PASS | No Phaser import in `src/core` (2 comment mentions only) |
| V15 | PASS | `SPLITTER = { radius: 12, speed: 1.0, splitDistance: 400 }`, `SHARD = { radius: 6, speed: 1.2 }`; Splitter test for shapes/kinds/speeds; factory test: seven different kinds (six launchable + Shard), none but the Bolt uses the default; sixths with a fixed `rng` and about 1/6 each seeded; the Shard is not launchable |
| V16 / F5 / F8 | PASS | Tests: 400 px from the start for 200 Spawner launches toward random places and the corner; never splits if it leaves first or is outside when due; Shards fly straight and are removed only when fully outside + 20 px; border sweep; 10-minute mixed run counts `removed = spawned - splits + shards`. Sims A and B: 0 stationary, 0 early removals, every unsplit Splitter removed normally |
| V17 / F3 | PASS | Tests: split frame checks the Splitter's own move; new Shards only from the next frame; Shard kills a still, stunned or immune player; no tunneling at 20000 px/s; brute-force test over turn, split and first-Shard frames. Sims: 390,880 comparisons, 0 mismatches |
| V19 / F9 | PASS | Pace tests pass with all six types (11 player places, 0-60 s and at the cap). No type below 1.0x (Splitter 1.0x, Shard 1.2x). Matches dev (0.600 s) and evaluator (0.650 s) longest gaps, limit 2.0 s |
| V20 (gameplay part) | PASS | SkinManager suite passes; both skins have `splitter` and `shard` drawings (compile-checked `Record<ProjectileKind, ...>`): Classic orange hexagon / orange-yellow triangle, Binary blue hexagon with `10` / triangle with `1` |
| V20 (looks) | NOT TESTED (needs human) | |
| V4-V11, V13 (regression) | PASS | Their suites pass unchanged |
| F1 | PASS (core) | No new throw paths found (`takeChildren` returns [] for zero speed); no browser run |
| V14 / F2 | NOT TESTED (needs human) | P burst now includes Splitters, and more Shards are alive than in v17 |
| V12 | NOT TESTED (needs human) | Manual play-through |
| V18 | NOT TESTED (needs human) | Architect's check, list below |

## Human checklist for item 10 (`npm run dev`) - V18, V14 and V20 looks
- [ ] Splitter (both skins): hexagon with a flat side forward, clearly different from the Bolt (smaller circle) and the Seeker star; rotates with its direction.
- [ ] The split after 400 px (about 2.2 s at base speed) is readable: you can see the two Shards leave sideways at 90 degrees, and they are dodgeable (walk or blink). Is 400 px a good value (v18 "pending architect confirmation")?
- [ ] Splitters now split for players near the walls too; in corners about 28% still leave before splitting. Is that fine?
- [ ] Shard (both skins): small triangle pointing where it flies, readable at 1.2x and at the cap.
- [ ] Classic colors: Shard `0xffb020` vs Lance `0xff9800` are close shades of orange; Splitter `0xff5a1f` sits between the Bolt red and the Lance orange (evaluator observation 1). Easy to tell apart?
- [ ] Binary colors: Splitter `#5b7cff` and Shard `#a9bcff` (blue) vs the cyan armed ring and stunned player `#5cd6ff` (evaluator observation 2). Easy to tell apart? The Binary Splitter is blue, not orange (2.9 only names orange for Classic).
- [ ] The faint ring showing each hit circle is visible on both.
- [ ] V14: press P in both skins with all six types and read the fps (about 50 or more), also once the Splitters have split.
- [ ] Still not a waiting game (pace) and not too hard early, with six types at equal chances.
- [ ] V12: full play-through: walk, blink, ring stun, K, game over, restart.

## Missing tests
None. Every 2.8 rule for the Splitter and Shard has a test: 400 px from its start whatever the aim point (v18), not due before, due in the
reaching frame, once only, exact float sum, long frame, dt <= 0, center inside only (edge counts), outside when due -> never splits, Shard
position/direction/order/speed with a multiplier, Shards never split or turn, step 6b order and the split-frame hit, new Shards from the next
frame, Shard lethal while stunned or immune, no tunneling, unique `kind` (section 5 item 10), brute-force hits over turn and split frames
(section 5 item 10). The step 6b call order in `GameScene.ts` (game layer) is not unit-tested; I checked it by reading: `resolveProjectileHit`,
then `splitProjectiles`, then `removeOutsideProjectiles`.

## Observations (not failures)
1. The developer log's item 10 section says `Splitter.test.ts` has 23 tests; after the v18 follow-up it has 22 (the v18 section explains 633 - 2 + 1 = 632). Consistent.
2. A due Splitter is due for one frame only; GameScene always runs step 6b, so this is fine (evaluator observation 4).
3. The 400 px count starts at the spawn point, up to 12 px outside the arena, so the split happens about 388-400 px inside ("from its start", as the doc says).

## Bug list
None.
