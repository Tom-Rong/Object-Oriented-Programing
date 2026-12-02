# 03b - Stun walls v4 update - Tester report

**Overall verdict: PASS.** No bugs found. V12 needs the human.

Tested against DEVELOPMENT_DOC.md v4: the v4 row, 2.3, 2.4, 2.6, 3.5 and 4.3. I read
logs/03b-stun-walls-v4-developer.md, logs/03b-stun-walls-v4-evaluator.md (PASS) and the v3 report
logs/03-stun-walls-tester.md. I did not edit any source, test or doc file. The throwaway probe,
the Chrome profile and its output are in the session scratchpad, not in the repo.

## Commands and results

| Command | Result |
|---|---|
| `npm install` | Skipped because `node_modules` is already present |
| `npm run build` (`tsc --noEmit && vite build`) | Exit 0. Zero TypeScript errors. 20 modules, `dist/assets/index-B4C3aE4j.js` 1,489.36 kB (Phaser size warning only) |
| `npm test` (`vitest run`) | Exit 0. **9 files, 113 tests, all passed** |
| `grep -rni phaser src/core` | One hit, the comment at config.ts:1 ("no Phaser"). No imports |
| Probe: `npx vite-node <scratchpad>/probe/probe.ts` (imports `src/core` by absolute path) | ALL PROBE CHECKS OK (details below) |
| `npx vite preview --port 4793 --strictPort` | HTTP 200. Stopped with taskkill afterwards; port 4793 confirmed free, no parent process left |
| Headless Chrome `--headless=new --virtual-time-budget=12000 --dump-dom` (20 s timeout, separate profile) | Exit 0, run once. No Chrome process with that profile left over |

I did not measure timing or animation.

### Test counts per file
| File | Tests |
|---|---|
| WallSpawner.test.ts | 31 |
| Player.test.ts | 25 |
| PlayerStun.test.ts | 14 |
| CollisionSystem.test.ts | 13 |
| StunStatus.test.ts | 9 |
| MovementController.test.ts | 7 |
| StunWall.test.ts | 6 |
| config.test.ts | 5 |
| Entity.test.ts | 3 |
| **Total** | **113** |

Every `src/core` class has tests. Entity, MovementController, Player (Player.test + PlayerStun.test),
StunStatus, StunWall, WallSpawner, CollisionSystem and config each have their own file. Hazard is
abstract and is covered through StunWall.test.ts. interfaces.ts holds types only.

## Probe results (doc 3.5 frame loop, variable frame times)
The probe copies GameScene.update steps 1-4 (input, `player.update`, wall check and `applyStun`
when `canBeStunned()`, `wallSpawner.update/spawn`, `wall.update`, filter expired). It uses the
real default `Player`, `WallSpawner`, `CollisionSystem` and config.
- 8 seeds (1, 2, 3, 42, 1234, 9999, 31337, 777), 600 simulated seconds each, 221,335 frames.
- Frame times were random between 1/144 and 1/30 s, with a 1 % chance of a 100-250 ms hitch.
- Input was a mix of random targets (some outside the arena), chasing the live wall every frame,
  standing still, and click spam.

| Check | Result |
|---|---|
| Never more than 1 wall | OK. Max walls = 1 |
| Spawns only at 10 s checks | OK. 480 checks (60 per seed). Check k never fired before k x 10 s, and never late beyond hitch catch-up |
| Spawn skipped while a wall is alive | 0 checks found a live wall (8 s life is shorter than the 10 s check), as the doc predicts. No spawn ever happened with a live wall |
| Timeline 10 / 18 / 20 s | OK. Seed 1 spawns at 10.016 and 20.006 s, and its walls are removed at 18.015 and 27.994 s. Seed 42 spawns at 10.002, 20.043 and 30.001 s, and removes at 17.979 and 27.935 s. Every wall was removed within one frame of 8.0 s (lifetime counted from the start of its spawn frame, see N2) and never lived longer |
| Wall position | OK. All 479 walls were exactly 120 px from the live player position, 32 x 32 and fully inside 1280 x 800 |
| Player never leaves the arena | OK. x always in [14, 1266] and y in [14, 786], finite |
| Stun leaves position unchanged | OK. 741 stuns, position identical before and after `applyStun`, target null |
| Stun length 1.0 s, immunity 1.5 s | OK. On every frame, `isStunned()` matched "less than 1.0 s since the stun" and `isImmune()` matched "between 1.0 and 2.5 s" exactly, including hitch frames |
| No stun-lock (F4) | OK. The gap between two stuns was always 2.5 s or more (1.0 + 1.5) |
| Target ignored while stunned | OK. Target always null during a stun despite click spam and wall chasing |

Note: 1 of 480 checks (seed 1, the 30 s check) spawned nothing because all 9 angles fell outside
the arena while the player was in a corner. Doc 2.4 allows this ("then skip this spawn").

## F1 (load only)
The production build loaded once in headless Chrome with a 12 s virtual-time budget, which is past
the first 10 s wall check. The only console line was the Phaser v3.90.0 (WebGL) banner. There were
no Uncaught or page errors. The canvas is 1280 x 800 and is scaled to 1120 x 700 in the 1280 x 800
window. I could not see the canvas content, so wall appearance is left to V12.

## Criteria

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| V1 | Build, zero TS errors | **PASS** | `npm run build` exit 0 |
| V2 | `npm test` passes, every core class tested | **PASS** | 113/113 in 9 files, see the table above |
| V3 | No phaser import in src/core | **PASS** | grep finds only the config.ts:1 comment |
| V4 | Movement 320 px/s, stops within 2 px (regression) | **PASS** | MovementController.test.ts:8-11 and :27, and Player.test.ts:38-94, assert 320 and 2 px literally and pass |
| V5 | Dash | N/A | Backlog item 6 |
| V6 | 1.0 s stun, frozen in place, 1.5 s immunity, no stun-lock | **PASS** | PlayerStun.test.ts covers: position unchanged (faces, corner, overlapping, center inside); frozen for 1.0 s under input; walk-off during immunity with 0 stuns; re-stun after immunity; F4 when standing still and when re-targeting (at least 1.5 s free). StunStatus.test.ts:17-39 covers 1.0 s then 1.5 s. config.test.ts pins `STUN = {duration 1.0, immunity 1.5}` with no `pushback`. The probe confirms this on 741 stuns |
| V7 | Walls removed after 8 s (F5) | **PASS** | StunWall.test.ts:39-54 (not expired at 7.9 s, expired at exactly 8.0 s). PlayerStun.test.ts:273-297 (no wall older than 8 s, none in the 8-10 s gap). Probe: removed within one frame of 8.0 s |
| V8 | Tunneling | N/A | Backlog item 4 |
| V9 | Difficulty | N/A | Backlog item 5 |
| V10 | High score | N/A | Backlog item 7 |
| V11 | Player stays in arena (F6) | **PASS** | Player.test.ts V11 block. PlayerStun.test.ts:229-270 (stun at edges and corners, 600 s fuzz with v4 spawning). Probe: inside on all 221k frames |
| V12 | Manual play-through | **Needs human** | Checklist below |
| V13 | Every 10 s, first at 10 s, one at a time, 120 px, fully inside | **PASS** | WallSpawner.test.ts covers: defaults 10/120/32/1/8; due at 10.0 s but not at 9.9 s or at 3/6/9 s; 6 checks in 60 s; skip with a live wall and 0 rng calls; a wall with 1 ms left blocks; an expired wall does not; timeline 10/18/20/28/30 s; a 25 s lifetime gives skips at the right checks; a 600 s run with max 1. The ring, fit and retry tests are kept. The probe agrees |
| F1 | No crash on load | **PASS (automated, load only)** | See the F1 section |

### Missing-test check (doc 2.3 / 2.4 rules in scope)
Each of these rules has a passing test with the doc's literal values:
- stun on contact (frozen, lose target, 1.0 s)
- immunity 1.5 s, with walk-off and pass-over
- input ignored while stunned (2.1)
- 32 x 32 wall
- check every 10.0 s, first at 10.0 s
- 120 px ring, about 83 px clear
- fully inside the arena
- 8 retries, then skip
- no overlap (tested with cap 4)
- 8.0 s lifetime
- one at a time, with the skip before any rng call

Dash into wall belongs to item 6. **No missing tests.**

### Edge cases the tests do not cover (non-blocking)
- **E1:** No unit test runs the full loop with variable frame times and hitches. The tests use a
  fixed 60 fps or chosen steps, plus a random-dt fuzz in Player.test.ts without walls. The probe
  covered this case and found nothing.
- **E2:** No test checks a stun that starts in the same frame as a wall spawn or a wall expiry.
  This is safe by construction: step 3 runs before step 4, and expired walls are filtered at the
  end of each frame. The probe covered it implicitly.
- **E3:** A wall can be skipped when the player sits in a corner (about a 7 % chance with 9 random
  angles from an exact corner). Doc 2.4 allows this, but it means a 20 s gap between walls can
  happen in play.

## Bug list
None.

## Notes for the human / architect
- **N1:** Same as evaluator G1. A player standing still on a wall is stunned again every 2.5 s, up
  to 3-4 times per wall. This meets F4 as written. Please confirm it is intended.
- **N2:** Same as evaluator G5. A wall's 8.0 s lifetime includes its spawn frame, so it disappears
  about one frame before 8.0 s counted from the end of that frame. This is not visible in play.
- **N3:** Same as evaluator N4. Check in the browser that the stunned (yellow) and immune
  (see-through) looks are still readable when the player is drawn over a wall.

## V12 checklist for the human (v4)
1. Start a run. The player is at the center, and no wall is visible for the first ~10 s.
2. At ~10 s, one 32 x 32 wall appears about 120 px from the player, fully inside the arena.
3. There is never more than one wall on screen.
4. The wall disappears at ~18 s. The next one appears at ~20 s, then ~30 s, ~40 s, and so on.
5. Walk into a wall. The player stops exactly where it touched, is **not** pushed back, and turns yellow.
6. Right-clicks are ignored for ~1 s while stunned.
7. After the stun, the player is see-through (immune) for ~1.5 s and can walk off or over the wall
   without being stunned again.
8. Stand still on the wall after the stun. The player is stunned again about every 2.5 s, never right away.
9. Move the player into edges and corners while walls appear. It never leaves the arena, and no
   wall is drawn partly outside.
10. Play for a couple of minutes. There are no freezes and no errors in the browser console.
