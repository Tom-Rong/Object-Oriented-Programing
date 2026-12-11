# 09 - Crescent and Seeker star - Tester report

Doc: DEVELOPMENT_DOC.md v16 (2.8 incl. Turn details v15/v16, 2.9 Crescent and Seeker star row, 3.5 step 5b, 4.3).
Uncommitted working tree on top of HEAD e9d3781.
Inputs: logs/09-crescent-seeker-developer.md (incl. the v16 follow-up), logs/09-crescent-seeker-evaluator.md (PASS).
Scope: Crescent, Seeker star, `lastMove`, `retargetProjectiles`, their drawings in both skins. Splitter and Shard (item 10) are not built.

## Verdict: **PASS**

Everything a script can check passes. V12, V14, V18 and the looks part of V20 need a human and are **not tested** (checklist below).
I did not run the game in a browser this time; the skin code was checked by reading and by the build (exhaustive `Record<ProjectileKind, ...>` maps).

## Commands
| Command | Result |
|---|---|
| `npm install` | Not needed (`node_modules` present) |
| `npm run build` | `tsc --noEmit` 0 errors; vite: 60 modules, `dist/assets/index-DWdDeXCS.js` 1,519.83 kB (352.80 kB gzip), built in 5.3 s. Only the usual large-chunk size notice |
| `npm test` | 24 files, **597 tests, all pass** (10.5 s). `TurningProjectiles.test.ts` 31 tests; `ProjectileTypes.test.ts` 94; `ProjectileFactory.test.ts` 15 |
| Search for `phaser` in `src/core` | 0 matches |

## Own simulations (scratch files in the session temp folder, run with `npx vite-node`, not in the repo)
**A. Mixed run, brute force (V16, V17).** 30 seeds x 60 s, Crescent and Seeker star only, spawn every 0.25 s at 1.0x-2.5x speed,
frame time 1/60 s with 10% frames at 0.05 s, a moving player (new target every 0.5 s, random blinks), `retargetProjectiles` each frame.
Every projectile within 120 px of the player was checked against a brute-force check (2001 time samples of both straight moves).

| Measure | Result |
|---|---|
| Frames / hit comparisons | 108,000 / 194,626 (90 within 0.05 px of touching skipped as ambiguous) |
| Missed hits / false hits | **0 / 0** |
| Frames where a projectile did not move | 0 |
| Frames where the move was not `start + lastMove` (not straight) | 0 |
| Crescents spawned / removed before turning | 4,335 / **0** |
| Seeker stars spawned / removed before deciding / turned | 4,282 / **0** / 3,759 |
| Removed while not fully outside arena + 20 px | 0 |
| Most alive at once | 31 |

**B. Turn frames (2.8 "Hits after a turn", v16).** 4,000 single Crescents and Seeker stars at 180-450 px/s; on the frame each turned,
20 random player moves near that frame's path were compared with brute force: 48,728 hits, **0 missed, 0 false**.
Rebuilding the move from the new velocity (`velocity x dt`, the old way) would have missed 9,241 of those hits, so `lastMove` is needed and works.

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | 0 TypeScript errors |
| V2 | PASS | 597/597. New core classes `Crescent`, `SeekerStar` and `retargetProjectiles` have tests (`tests/TurningProjectiles.test.ts`) |
| V3 / F7 | PASS | No Phaser import in `src/core` |
| V15 | PASS | Radius 18 / 1.1x Crescent, radius 9 / 1.0x Seeker; `kind` unique per type; fixed-rng fifths and seeded equal chances (5 built types; 6 once item 10 lands, section 5 item 8) |
| V16 / F5 / F8 | PASS | Tests: Crescent from 201 border points x 6 targets at 450 px/s turns exactly once outside and leaves; Seeker from 301 points with a moving player decides inside and leaves; 10-minute mixed run. Sim A: 0 stationary, 0 removed early, 0 Crescents removed unturned |
| V17 / F3 | PASS | Turn-frame hit test, Crescent kills on its return path also while stunned or immune; sims A and B: 0 mismatches against brute force |
| V19 / F9 | PASS | Pace tests pass with all five types (10 places, 0-60 s and at the cap); no type below 1.0x (factory test). Matches developer (0.617 s) and evaluator (0.600 s) gaps, limit 2.0 s |
| V20 (gameplay part) | PASS | SkinManager suite passes; both skins have a drawing for every kind (compile-checked `Record`); new colors are not used by other types |
| V20 (looks) | NOT TESTED (needs human) | |
| V4-V11, V13 (regression) | PASS | Their suites pass unchanged |
| F1 | PASS (core) | No new throw paths found; no browser run |
| V14 / F2 | NOT TESTED (needs human) | P burst now includes Crescents and Seeker stars |
| V12 | NOT TESTED (needs human) | Manual play-through |
| V18 | NOT TESTED (needs human) | Architect's check, list below |

## Human checklist for item 9 (`npm run dev`) - V18 and V20 looks
- [ ] Crescent (both skins): clearly larger than the player, thick crescent (not a sliver), easy to tell from Bolt/Lance/Wave, rotates with its direction.
- [ ] Crescent: the turn at the far edge and the return trip (200 px along its starting side) are readable and dodgeable; it never sits still.
- [ ] Seeker star (both skins): four-point star, readable at full speed; the dimmer look after its decision is visible.
- [ ] Seeker star: its turn halfway is fair to dodge; standing within 120 px when it decides means it does not turn.
- [ ] The faint ring showing each full hit circle is visible enough (the star fills only part of its circle).
- [ ] Binary: the Seeker star's gold (`#ffe14d`) is not confused with the pale yellow arming ring (evaluator observation 5).
- [ ] V14: press P in both skins with the mixed types and read the fps (about 50 or more).
- [ ] Open question from section 6: equal chances for all five types from the start - fair or too hard early?
- [ ] V12: full play-through: walk, blink, ring stun, K, game over, restart.

## Missing tests
None that block. Every 2.8 rule for the Crescent and the Seeker star (turn moment, once only, return point incl. middle/corner/inside cases,
never-entered, corner clip, 120 px boundary both ways, long frame, aim point from the Spawner incl. NaN target, speed kept, `lastMove` hit)
has a test.

## Observations (not failures)
1. The Seeker star has no test of its own for killing a stunned or immune player. It is a circle and uses the same hit path as the Bolt,
   which is tested for this in `tests/projectileSteps.test.ts`; sim A also covers it indirectly.
2. V17's brute-force test in the suite (`tests/sweptCapsule.test.ts`) covers shapes, not turn frames; the turn-frame case is covered by one
   targeted test plus my sim B. Item 10 (split frames) could add a brute-force turn/split-frame test to the suite.
3. Evaluator observation 1 still applies: `kind` defaults to `'bolt'`, so a new subclass that forgets to override it is drawn as a Bolt.

## Bug list
None.
