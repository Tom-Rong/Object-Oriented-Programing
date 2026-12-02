# 04 Projectiles, Spawner, CollisionSystem, game over: Tester report

**Overall verdict: FAIL (one missing test, B1).** Every behavior I checked works. The build, all
205 tests, and a 10-run probe of 6,000 simulated seconds pass with zero disagreements against a
brute-force collision check. The only failure is process-level: the 2.3 rule "Projectiles pass over
walls" has no test, and the tester rules count an untested 2.3 rule as a FAIL. It is a one-test fix.
V12 needs the human.

Tested against DEVELOPMENT_DOC.md v6: the v6 row, 2.3 projectile rows and "Frame time cap", 2.6,
3.2, 3.5 steps 0-7 and 4.3. I read logs/04-projectiles-developer.md and
logs/04-projectiles-evaluator.md (PASS). I did not edit any source, test or doc file. The throwaway
probe scripts and outputs are in the session scratchpad (`probe/probe.ts`, `probe/d2.ts`,
`probe/out600.txt`), not in the repo.

## Commands and results

| Command | Result |
|---|---|
| `npm install` | Skipped because `node_modules` is already present |
| `npm run build` (`tsc --noEmit && vite build`) | Exit 0. Zero TypeScript errors. 25 modules, `dist/assets/index-DPb4p4Eh.js` 1,492.94 kB (only the usual Phaser chunk size note) |
| `npm test` (`vitest run --reporter=verbose`) | Exit 0. **14 files, 205 tests, all passed** (1.35 s) |
| `grep -rniE "import .*phaser\|from ['\"]phaser" src/core` | No matches (V3). `grep -rni phaser src/core` finds only comments (config.ts:1, frameTime.ts:4) |
| Probe: esbuild bundle of `probe/probe.ts` (imports `src/core` by absolute path), `node probe.mjs 600` | 10 runs x 600 s, 324,466 frames, 82 s wall time. All checks OK (details below) |
| Probe: `node d2.mjs` (targeted fuzz of the evaluator's D2 case) | Confirms D2. Doc-level, not a code bug (see N1) |
| `npx vite preview --port 4797 --strictPort` | HTTP 200. Stopped with taskkill afterwards (server and child). Port 4797 confirmed free |
| Headless Chrome `--headless=new --virtual-time-budget=15000 --dump-dom` (30 s timeout, separate profile) | Exit 0, run once. No Chrome process with that profile left over |

I did not measure timing or animation.

### Test counts per file
| File | Tests |
|---|---|
| WallSpawner.test.ts | 32 |
| Player.test.ts | 25 |
| CollisionSystem.test.ts | 24 (+11) |
| Spawner.test.ts (new) | 22 |
| projectileSteps.test.ts (new) | 21 |
| PlayerStun.test.ts | 19 |
| StunWall.test.ts | 13 |
| Projectile.test.ts (new) | 11 |
| StunStatus.test.ts | 9 |
| wallStun.test.ts | 9 |
| MovementController.test.ts | 7 |
| config.test.ts | 7 (+2) |
| Entity.test.ts | 3 |
| frameTime.test.ts (new) | 3 |
| **Total** | **205** |

Every `src/core` class and function has tests. The new ones are `Projectile`, `Spawner`,
`CollisionSystem.circleCircle` / `sweptCircleCircle`, `capFrameDt`, `updateProjectiles` and
`resolveProjectileHit`. Hazard is abstract and is covered through Projectile and StunWall.
interfaces.ts holds types only.

## Probe results (real doc 3.5 loop, variable frame times)
The probe runs GameScene.update steps 0-6 with the real core code in GameScene's order:
`capFrameDt(deltaMs)`, capture `playerStart`, scripted input, `player.update(dt)`,
`resolveWallStun`, `spawner.update(dt, 1000)` with the `update(0, 1000)` catch-up loop and
`spawn(player.position, 180, rng)`, `WallSpawner` update/spawn, `wall.update`, expiry filter,
`updateProjectiles`, `resolveProjectileHit`.
- Seeds 1-10, 600 simulated seconds each (6,000 s, 324,466 frames, 6,000 projectiles).
- Frame deltas: 95 % 6-28 ms, 4.6 % 33-73 ms, 0.4 % 200-3,200 ms hitches (9,877 frames over 50 ms, all capped to 50 ms).
- Scripted players (2 seeds each): `still` (never moves), `wander` (random targets), `dodge`
  (sidesteps the most imminent threatening projectile), `wallseek` (walks onto the live wall),
  `edgewall` (waits near the top or bottom edge, walks onto every fresh wall). The last two get
  stunned often, so they are hit while stunned or immune.
- A hit is "record and continue". I call `resolveProjectileHit` repeatedly on the kept list until it
  returns null, so I get every projectile the code flags in that frame. Then I set `alive = true`
  again and drop the flagged projectiles.
- Independent check: for **every** projectile on **every** frame (including the ones step 5 just
  removed), a 1,000-sub-step brute-force minimum distance between player and projectile over the
  frame, compared with 20 px. I used two player-path models: (a) linear from start to end over the
  frame (the doc's model), and (b) the real path (320 px/s along the segment, then stopped).

| Check | Result |
|---|---|
| Hits vs brute force (doc model) | OK. 1,978 code hits = 1,978 brute-force hits. **0 missed overlaps, 0 false hits**, 0 borderline cases (within 1e-6 px) |
| Hits vs brute force (real path) | OK in the loop. 0 overlaps on the real path that the code missed. 0 hits that only the real path has. See N1 for a targeted case |
| Removed in step 5 before the step 6 check | OK. 0 removed projectiles came within 20 px of the player in their last frame |
| Hits while stunned / immune | OK. 10 hits while stunned and 64 while immune, all detected (lethal at all times, 2.3 v6) |
| First projectile at 1.0 s | OK. It spawns in the first frame whose end time reaches 1.0 s (frame ends 1.0001-1.0256 s across seeds) |
| One per 1000 ms | OK. After **every** frame, the number spawned = floor(elapsed time), with 0 error on all 324,466 frames. 600 per 600 s run. The catch-up loop never needed more than 1 spawn per frame (as expected with the 50 ms cap) |
| Spawn points on the border | OK. 6,000 of 6,000 exactly on an edge (`x` or `y` equal to 0, 1280 or 800) |
| Uniform along the border | OK. 16 equal perimeter bins: chi-square 18.70 with 15 dof (5 % critical value 25.0). Side shares T/R/B/L 0.2998 / 0.1883 / 0.3185 / 0.1933, expected 0.3077 / 0.1923 / 0.3077 / 0.1923 |
| Aim at the player's spawn-time position, 180 px/s | OK. Speed error at most 6e-13 px/s. Normalized cross product with the direction to the player's position at spawn at most 2e-16, and never pointing away |
| Projectile count bounded (F5) | OK. At most 9 alive at once (5 for a still player). No projectile kept once fully past arena + 20 px, and none removed early (0 / 0) |
| Player never leaves the arena (F6) | OK. x in [14, 1266] and y in [14, 786] on every frame |
| Walls | 600 spawned, 275 stuns, no errors (item 3 behavior unchanged) |

## F1 (load only)
The production build loaded once in headless Chrome with a 15 s virtual-time budget. That is past
the first projectile (1 s), the first game over of a player who never moves (a few seconds), and
the 10 s wall check. Console output: only the Phaser v3.90.0 (WebGL | Web Audio) banner. No
Uncaught or page errors. The canvas is 1280 x 800, scaled to 678 x 424 in the headless window.
Canvas content was not inspected, so the game-over text and the grey player are left to V12.

## Criteria

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| V1 | Build, zero TS errors | **PASS** | `npm run build` exit 0 |
| V2 | `npm test` passes, every core class tested | **PASS** for the run. Coverage is short one rule test (B1) | 205/205 in 14 files. Every core class and function has a test file |
| V3 | No phaser import in src/core | **PASS** | grep finds no imports, only comments |
| V4 | Movement 320 px/s, stops within 2 px (regression) | **PASS** | MovementController.test.ts and Player.test.ts unchanged and passing. config.test.ts pins 320 / 2 |
| V5 | Dash | N/A | Backlog item 6 |
| V6 | Stun 1.0 s, frozen, 1.5 s immunity, once per wall, no stun-lock (regression) | **PASS** | PlayerStun / StunStatus / wallStun tests unchanged and passing. Probe: 275 stuns, no errors |
| V7 | Projectiles removed outside arena + 20 px, walls after 4 s (F5) | **PASS** | Projectile.test.ts:45-85 checks the exact limit (center 26 px out, i.e. edge 20 px past) against 0.01 px past it, on all 4 edges and all 4 corners. projectileSteps.test.ts:30-47 checks step 5 removal and keep cases. projectileSteps.test.ts:182-221 runs 10 simulated minutes (at most 10 alive). Walls: StunWall.test.ts and PlayerStun.test.ts (4.0 s) still pass. Probe: 0 wrong removals, 0 kept outside, at most 9 alive |
| V8 | No tunneling (F3) | **PASS** | CollisionSystem.test.ts:103-135 (pass-through, exactly 20 vs 20.01 px, t clamped, crossing at different times, parallel, symmetric). projectileSteps.test.ts:72-179 (head-on and 30 deg at 450 / 2000 / 10000 px/s in one 50 ms frame, player moving into the path, exact boundary for a player moving away, a projectile spawned this frame, 500-shot fuzz at 450 px/s). All use radii 14 + 6 = 20. Probe: 0 disagreements in 1,978 hits |
| V9 | Difficulty | N/A | Backlog item 5 (base interval and speed are used as the doc says) |
| V10 | High score | N/A | Backlog item 7 |
| V11 | Player stays in arena (F6) | **PASS** | Player.test.ts and PlayerStun.test.ts V11 blocks still pass. Probe: inside on all 324k frames |
| V12 | Manual play-through | **Needs human** | Checklist below |
| V13 | Wall spawning (regression) | **PASS** | WallSpawner.test.ts 32/32. Probe: 60 walls per 600 s run |
| V14 | F2 stress tools | N/A | Backlog item 5 |
| F1 | No crash on load | **PASS (automated, load only)** | See the F1 section |

### Missing-test check (doc 2.3 rules in scope for item 4)
| 2.3 rule | Test |
|---|---|
| Projectile radius 6 | config.test.ts, Projectile.test.ts, Spawner.test.ts:179 |
| Base speed 180 px/s | config.test.ts, Spawner.test.ts:136 |
| Spawn on the border, aimed at the spawn-time position, straight line | Spawner.test.ts:77-162 |
| Spawn details (uniform over 4160 px, one rng call, clockwise, exactly on the edge, zero-length aim goes to the center) | Spawner.test.ts:71-134, 168 |
| **Projectile vs walls: pass over walls** | **None (B1)** |
| Cleanup at arena + 20 px | Projectile.test.ts:45-85, projectileSteps.test.ts:30-47 |
| Hit = game over (`alive = false`) | projectileSteps.test.ts:51-62, 73-81. The scene-level stop and text go to V12 |
| Interval 1000 ms, first at 1.0 s, leftover kept, one per call, dt = 0 catch-up | Spawner.test.ts:14-64 |
| Lethal while stunned or immune | projectileSteps.test.ts:138-155 |
| Frame time cap 0.05 s | frameTime.test.ts, config.test.ts |

### Edge cases the tests do not cover (non-blocking, the probe covered them)
- **E1:** No unit test runs steps 0-6 together with walls, stuns and variable frame times. The
  probe did this for 6,000 s with no disagreement.
- **E2:** No test checks hit detection on a frame where the player reaches its target partway through
  the frame. See N1. This is a doc-level question, not a code bug.
- **E3:** No test covers the catch-up loop with a tiny interval. It is safe with the doc values
  (evaluator N2). It matters for item 5.
- **E4:** A projectile spawned in step 4 moves a full `dt` in step 5 of the same frame, and it aims
  at the player's end-of-frame position. So it acts as if it spawned at the start of the frame, up to
  9 px (180 x 0.05) ahead. This is consistent with 3.5 and not visible in play.

## Bug list (for the Developer)
| # | Steps / test | Expected | Actual |
|---|---|---|---|
| B1 | Doc 2.3 "Projectile vs walls: Projectiles pass over walls". Search tests/*.ts for a projectile with a `StunWall` on its path | A test shows that a projectile whose path crosses a live (and a spent) `StunWall` keeps its velocity and straight-line position, is not removed, and the wall is not marked spent or changed. For example, run the step 4-5 sequence with a wall on the line and check that the position equals start + v * t | No such test. The behavior is correct by construction: `Projectile` and `updateProjectiles(projectiles, dt, arena)` have no wall input. But the rule is untested, which counts as a FAIL under the tester rules. **Test-only fix, no source change needed** |

No functional bugs found.

## Notes for the human / architect
- **N1 (confirms evaluator D2, doc-level):** The swept check models the player's motion as linear
  over the whole frame (doc 2.6 says "start and end positions"). When the player reaches its target
  partway through the frame and stops, the real path is different. I ran a targeted fuzz: 200,000
  frames per speed, the player arriving after 3-16 px, a projectile crossing nearby, and a
  1,000-sub-step brute force on the real path. Results:
  - At 180 px/s: 1,139 real-path overlaps were missed (at most 2.83 px deep), and 146 hits were
    reported with no real overlap.
  - At 450 px/s: 2,050 missed (at most 3.77 px deep) and 1,177 hits with no real overlap.

  The start and end positions are always checked, so no overlap is ever drawn on screen without a
  game over. Only a sub-frame graze is affected. In the 6,000 s of realistic play the probe found
  0 such cases. The code follows the doc as written. If "never passes through undetected" should
  also hold for the real path, the doc needs to say so (for example, sweep the player only over the
  time it is actually moving, or split the frame at arrival). This links to the open question about
  dash frames in item 6.
- **N2:** Evaluator D1 (the step 5 then step 6 ordering is safe only below about 690 px/s) is now
  in doc 2.6. The probe saw 0 cases at 180 px/s.

## V12 checklist for the human (item 4)
1. Start a run (`npm run dev`). For the first second there are no projectiles. At about 1 s the
   first red circle appears exactly on an arena edge.
2. Projectiles keep coming at about one per second, from all four sides and from corners. Top and
   bottom get a bit more than left and right.
3. Each one flies in a straight line, at a steady speed (about 180 px/s, roughly 7 s to cross the
   arena), toward where the player was when it appeared. Moving after it spawns does not steer it.
4. Projectiles fly over stun walls (fresh and spent) without stopping, bending, or stunning anything.
5. Projectiles disappear just after leaving the arena. Over a couple of minutes the screen never
   fills up.
6. Let one touch the player: "Game over: click to restart" appears, the player turns grey,
   and everything stops (no movement, no new projectiles or walls). Right-click does nothing.
7. Get stunned by a wall, then let a projectile hit you while stunned (yellow) or right after (immune).
   It is still game over.
8. Left-click restarts cleanly: player at the center, no projectiles or walls, first projectile again
   at about 1 s (restart already confirmed by the human).
9. Several restarts in a row cause no double spawning, no doubled input, and no console errors.
