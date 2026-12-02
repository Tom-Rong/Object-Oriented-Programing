# 03d: Stun ring (v7), tester report

Checked against: DEVELOPMENT_DOC.md v7 (working copy), sections 2.3, 2.4, 2.6, 3.5, 4.3
Developer report: logs/03d-stun-ring-v7-developer.md
Evaluator report: logs/03d-stun-ring-v7-evaluator.md (PASS)
Code: uncommitted working copy on top of f6e3c8d. Since the evaluator ran, only the comment at
src/game/scenes/GameScene.ts:75 (now "armed and not spent") and two doc wordings (3.2
`resolveWallStun` "armed, non-spent"; 2.4 "One at a time" no longer mentions `rng`) changed. I
confirmed both.

## Verdict: **PASS**

All automated criteria that apply pass. The probe found 0 bugs in 150 long runs. V12 needs a human
(checklist below).

## Commands and results

| Command | Result |
|---|---|
| `npm install` | Skipped because `node_modules` is already present |
| `npm run build` (`tsc --noEmit && vite build`) | Exit 0. Zero TypeScript errors. 25 modules, `dist/assets/index-CzEPvtq-.js` 1,492.85 kB |
| `npm test` (`vitest run`, also run with `--reporter=verbose`) | Exit 0. **14 files, 233 tests, all passed** (1.30 s) |
| `grep -rn phaser src/core` | No matches (exit 1) (V3) |
| Probe: esbuild bundle of the scratchpad `probe/probe.ts` (imports the real `src/core` through an esbuild alias), `node probe.mjs 600` | 150 runs x 600 s, 5,560,115 frames, **0 bugs** (details below) |
| `npx vite preview --port 4817 --strictPort` | HTTP 200. Stopped afterwards with `taskkill /T /F` (server and child). Port 4817 closed, no leftover vite node process |
| Headless Chrome `--headless=new --virtual-time-budget=15000 --dump-dom` (30 s timeout, separate temporary profile) | Exit 0, run once. No Chrome process with that profile left over; profile deleted |

The probe and the Chrome profile live in the session scratchpad, not in the repo. I did not measure
timing or animation.

### Test counts per file
| File | Tests |
|---|---|
| CollisionSystem.test.ts | 33 |
| Player.test.ts | 25 |
| PlayerStun.test.ts | 25 |
| WallSpawner.test.ts | 23 |
| projectileSteps.test.ts | 23 |
| StunWall.test.ts | 22 |
| Spawner.test.ts | 22 |
| wallStun.test.ts | 17 |
| Projectile.test.ts | 11 |
| config.test.ts | 10 |
| StunStatus.test.ts | 9 |
| MovementController.test.ts | 7 |
| Entity.test.ts | 3 |
| frameTime.test.ts | 3 |
| **Total** | **233** |

Every `src/core` class and function has tests. `Hazard` is abstract and is covered through
`Projectile` and `StunWall`; `interfaces.ts` holds types only.

## Probe (real doc 3.5 loop, steps 0-6)
The probe runs GameScene.update with the real core code in GameScene's order: `capFrameDt(deltaMs)`,
capture `playerStart`, scripted input (only when not stunned, like GameScene), `player.update(dt)`,
`resolveWallStun`, `spawner.update(dt, 1000)` with the `update(0, 1000)` catch-up loop,
`wallSpawner.update(dt)` / `spawn(player.position, walls)`, `wall.update(dt)` for every wall, expiry
filter, `updateProjectiles`, `resolveProjectileHit`. A projectile hit is recorded and the run goes
on (`alive` set back to true) so that each run covers the full 600 s.

- 6 scripted players x 5 frame-time profiles x 5 seeds = 150 runs of 600 simulated s (90,001 s,
  5,560,115 frames, 9,000 rings).
- Players: `still` (never moves), `wander` (new random target every 0.3-2.3 s), `edgeRunner` (holds
  right click toward a far point in a new random direction after each ring spawns, so it runs straight
  for the band), `backForth` (alternates between +200 and -200 px from the ring center, crossing the
  band again and again), `corner` (goes to a corner and waits, switching corner every 25 s, so rings
  stick out of the arena), `edgeHug` (walks along the arena border).
- Frame profiles: fixed 60 fps, fixed 144 fps, jitter 4-60 ms, spiky (3 % hitches of 50-1,000 ms),
  always 50 ms. All go through `capFrameDt`, so dt is at most 0.05 s.
- Independent checks on every frame: my own age per ring (sum of the same dt values), and my own
  touch test `abs(hypot(player - center) - 150) <= 14 + 4`, not using `CollisionSystem` or `WALL`.

| Check | Result |
|---|---|
| Ring centered exactly on the player at spawn | OK. 9,000 / 9,000 rings: center `===` player position at spawn (x and y), a copy and not the same object. Bounds `ring`, r 150, thickness 8. New ring has age 0, not armed, not spent |
| Every 10 s, one at a time | OK. Ring n spawns at 10n s plus at most one frame (largest delay 0.04999 s). 60 rings per 600 s run. 0 skipped checks, never more than 1 wall alive |
| Gone after 4 s (V7, F5) | OK. Every ring is removed on the frame its age reaches 4 s (age at removal 4.000-4.050 s), never alive past 4 s |
| No stun before the ring is armed | OK. Every stun is on a ring with age >= 0.3. `isArmed()` agreed with my own age >= 0.3 on every frame (0 late frames, 0 early) |
| Cannot leave the cage during the warning | OK. Over 157,867 arming-frame checks, the player was at most **108.8 px** from the center (limit 132 px; doc bound with the cap is 0.35 s x 320 = 112 px) |
| Every stun touches the band | OK. 5,563 stuns, distance from center at stun 132.001-147.968 px, so abs(d - 150) <= 18 every time. All stuns were from inside (see note N1) |
| No stun in the open inside or by a spent ring | OK. 0 stuns that my independent check did not expect (it excludes spent and arming rings) |
| Missed stuns | OK. **0** frames where the player could be stunned, touched an armed unspent ring, and was not stunned |
| Frozen in place, target lost | OK. Stun never moved the player; no movement on any frame while stunned; target cleared on every stun |
| Stun 1.0 s, immunity 1.5 s | OK. Stun length 1.000-1.050 s, stun + immunity 2.500-2.550 s (at most one capped frame of rounding) |
| No stun-lock (F4) | OK. Smallest gap between two stuns 6.75 s (>= 2.5 s required; one ring per 10 s, once per wall) |
| Player can walk out | OK. After 5,563 / 5,563 stuns the player later left the touch zone of the ring that stunned it |
| Player stays in the arena (F6) | OK. x in [14, 1266], y in [14, 786] on every frame |
| Projectiles (regression) | OK. 1 spawn per simulated second (catch-up loop), at most 9 alive at once, no exceptions |

Stuns per player script: `still` 0 (never reaches the band), `wander` 1,474, `edgeRunner` 1,104
(fewer because a runner near a wall is clamped before reaching the off-screen arc), `backForth`
1,475, `corner` 275, `edgeHug` 1,235. Each script got 1,500 rings.

## F1 (load only)
The production build loaded once in headless Chrome with a 15 s virtual-time budget. Console output:
only the Phaser v3.90.0 (WebGL | Web Audio) banner. No Uncaught or page errors. The canvas is
1280 x 800, scaled to 754 x 471 in the headless window. With no input the player is usually hit by a
projectile within a few seconds, so the run stops before the first ring at 10 s; the ring drawing
is not exercised by this load and is left to V12. Canvas content was not inspected.

## Missing-test check (doc 2.3 / 2.4 rules for this feature)
| Rule | Test |
|---|---|
| Ring radius 150, band 8, center = player at spawn, copy (does not follow), no rng | WallSpawner.test.ts "spawn position (v7)", config.test.ts, StunWall.test.ts |
| Clear space 132 px, touch rule from inside and outside, exact 18 / 18.01 px boundaries | CollisionSystem.test.ts circleRing, wallStun.test.ts, config.test.ts |
| Arena edge: ring may stick out, off-screen arc unreachable | WallSpawner.test.ts "arena edge", CollisionSystem.test.ts, PlayerStun.test.ts V11 |
| 0.3 s warning, cannot stun, counts toward the 4 s lifetime, 60 fps frame 18 or 19 | StunWall.test.ts, wallStun.test.ts, PlayerStun.test.ts "arming warning in the frame loop" |
| Cannot leave the cage during the warning (96 px < 132 px) | config.test.ts, PlayerStun.test.ts (WallSpawner ring on the player) |
| Lifetime 4 s, once per wall, one at a time, 10 s check | StunWall.test.ts V7, PlayerStun.test.ts, WallSpawner.test.ts timeline |
| Stun 1.0 s frozen, target lost, immunity 1.5 s, no stun-lock | PlayerStun.test.ts, StunStatus.test.ts, wallStun.test.ts |
| Projectiles fly over rings | projectileSteps.test.ts "projectiles pass over walls" |
| Flash toggles every 0.06 s of `age` | No unit test: it is in `src/game/Renderer.ts` (Phaser layer, 2.7). Covered by V12 |
| Dash into wall, wall spawning does not speed up | N/A until items 6 and 5 |

No rule in 2.3 / 2.4 for this feature lacks a test, apart from the Renderer flash, which is
Phaser-only by design.

## Criteria

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| V1 | Build, 0 TS errors | **PASS** | `npm run build` exit 0 |
| V2 | Tests pass, every core class tested | **PASS** | 233 / 233 in 14 files |
| V3 | No `phaser` in `src/core` | **PASS** | grep: no matches |
| V4 | Movement 320 px/s, stops within 2 px (regression) | **PASS** | MovementController.test.ts (7) and Player.test.ts (25) pass |
| V5 | Dash | N/A | Item 6 |
| V6 | Stun 1.0 s, frozen, 1.5 s immunity, once per wall, no stun-lock | **PASS** | PlayerStun / wallStun / StunStatus tests; probe: 5,563 stuns, lengths 1.000-1.050 s and 2.500-2.550 s, min gap 6.75 s, 0 movement while stunned |
| V7 | Projectiles removed outside arena + 20 px; walls removed after 4 s | **PASS** | projectileSteps.test.ts, StunWall.test.ts V7, PlayerStun.test.ts V7; probe: removal age 4.000-4.050 s, max 9 projectiles |
| V8 | No tunneling (regression) | **PASS** | projectileSteps.test.ts resolveProjectileHit (15 tests incl. 450 / 2000 / 10000 px/s and fuzz) pass |
| V9 | Difficulty | N/A | Item 5 |
| V10 | High score | N/A | Item 7 |
| V11 | Player stays in the arena | **PASS** | PlayerStun.test.ts V11 (3 tests incl. fuzz); probe: 5.56 M frames inside [14, 1266] x [14, 786] |
| V13 | Ring spawning, warning, touch rule | **PASS** | WallSpawner / StunWall / wallStun / CollisionSystem / PlayerStun tests; probe: 9,000 rings centered exactly, 0 stuns while arming, 0 missed stuns, 0 stuns off the band |
| V14 | F2 stress tools | N/A | Item 5 |
| V12 | Manual play-through | **Needs human** | Checklist below |
| F1 | No crash or freeze | **PASS (automated, load only)** | Headless load, no errors; probe 0 exceptions in 90,001 simulated s |
| F4 | No stun-lock | **PASS** | See V6 |
| F5 | No unbounded objects | **PASS** | See V7; never more than 1 wall |
| F6 | Player in arena | **PASS** | See V11 |

## V12 checklist for the human (ring)
1. Stand still for 10 s (dodge projectiles). A ring appears centered on the player.
2. Warning blink: for the first 0.3 s the ring flashes quickly (about 3 blinks) and is clearly
   visible. It does not stun if you are already moving.
3. Size: the ring (radius 150, band 8) feels like a cage with room to move but not too much. You
   cannot reach it during the blink.
4. Walk out: touching the band freezes the player (yellow) for about 1 s exactly where it touched.
5. Grey after stun: the ring turns grey and dim right away; walking over it does not stun again.
   After the stun the player is translucent for 1.5 s and can walk out.
6. Rings near an edge or corner stick out of the arena; only the visible part can be touched.
7. The ring fades during its last second and is gone 4 s after it appeared; the next one comes 10 s
   after the previous one.
8. Projectiles fly over the ring (drawn on top).

## Notes (non-blocking)
- **N1.** In normal play every stun is from inside (0 of 5,563 from outside). A player can only be
  outside an unspent ring after crossing it while stunned or immune, which cannot happen with one
  ring per 10 s. Touching from outside is still covered by unit tests (CollisionSystem, wallStun,
  PlayerStun "walking into the ring from outside").
- **N2.** The evaluator's fuzz tautology (tests/PlayerStun.test.ts:450) is still there. The probe
  checks the same thing independently (my own age sum), so nothing is missed.

## Bug list for the Developer
None.
