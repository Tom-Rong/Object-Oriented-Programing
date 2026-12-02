# 03c - Stun walls v5 update - Tester report

**Overall verdict: PASS.** No bugs found. V12 needs the human.

Tested against DEVELOPMENT_DOC.md v5: the v5 row, 2.3, 2.4, 2.6, 3.2, 3.5 and 4.3. I read
logs/03c-stun-walls-v5-developer.md, logs/03c-stun-walls-v5-evaluator.md (PASS) and the v4 report
logs/03b-stun-walls-v4-tester.md. I did not edit any source, test or doc file. The throwaway probe,
the Chrome profile and the outputs are in the session scratchpad (`probe5/`), not in the repo.

## Commands and results

| Command | Result |
|---|---|
| `npm install` | Skipped because `node_modules` is already present |
| `npm run build` (`tsc --noEmit && vite build`) | Exit 0. Zero TypeScript errors. 21 modules, `dist/assets/index-ChJy0V5t.js` 1,489.65 kB (Phaser chunk size warning only) |
| `npm test` (`vitest run`) | Exit 0. **10 files, 135 tests, all passed** (1.14 s) |
| `grep -rni phaser src/core` | One hit, the comment at config.ts:1 ("no Phaser"). No imports |
| Probe: `npx vite-node <scratchpad>/probe5/probe.ts` (imports `src/core` by absolute path) | `ALL PROBE CHECKS OK` (details below) |
| `npx vite preview --port 4795 --strictPort` | HTTP 200. Stopped with taskkill afterwards (server and child). Port 4795 confirmed free |
| Headless Chrome `--headless=new --virtual-time-budget=15000 --dump-dom` (20 s timeout, separate profile) | Exit 0, run once. No Chrome process with that profile left over |

I did not measure timing or animation.

### Test counts per file
| File | Tests |
|---|---|
| WallSpawner.test.ts | 32 |
| Player.test.ts | 25 |
| PlayerStun.test.ts | 19 |
| CollisionSystem.test.ts | 13 |
| StunWall.test.ts | 13 |
| StunStatus.test.ts | 9 |
| wallStun.test.ts | 9 |
| MovementController.test.ts | 7 |
| config.test.ts | 5 |
| Entity.test.ts | 3 |
| **Total** | **135** |

Every `src/core` class and function has tests: Entity, MovementController, Player (Player.test +
PlayerStun.test), StunStatus, StunWall, WallSpawner, CollisionSystem, config, and the new
`resolveWallStun` (wallStun.test.ts; also used by the PlayerStun.test.ts `frame()` helper and fuzz).
Hazard is abstract and is covered through StunWall.test.ts. interfaces.ts holds types only.

## Probe results (doc 3.5 loop, real code, variable frame times)
The probe runs GameScene.update steps 1-4 with the real default `Player`, `resolveWallStun`,
`WallSpawner`, `StunWall`, `CollisionSystem` and config: input, `player.update(dt)`,
`resolveWallStun`, `wallSpawner.update/spawn`, `wall.update(dt)`, filter expired.
- 8 seeds (1, 2, 3, 42, 777, 1234, 9999, 31337), 600 simulated seconds each, 221,654 frames.
- Frame times random between 1/144 and 1/30 s, with a 1 % chance of a 100-250 ms hitch (2,179 hitches).
- Input switched every 0.5-4.5 s between: standing still (no input), random targets (some outside
  the arena), chasing / standing on the center of the live wall every frame, and click spam.

| Check | Result |
|---|---|
| Each wall stuns at most once | OK. 240 stuns, no wall id stunned twice. Every stunning wall was `spent` afterwards; new walls are never spent at spawn |
| Spent walls really are harmless | OK. 3,729 frames where the player was stunnable (not stunned or immune) and touching a spent wall: 0 stuns. 3,365 of them with no target (standing on it) |
| A new wall can stun again | OK. 232 stuns came from a different wall than the previous stun |
| No missed stun | OK. Whenever a stunnable player touched a non-spent wall, that frame stunned |
| Never more than 1 wall | OK. Max walls = 1 |
| Spawns only at 10 s checks | OK. 480 checks (60 per seed). Check k never fired before k x 10 s; late only by hitch catch-up |
| Timeline 10 / 14 / 20 s | OK. Seed 3: spawn 10.011, gone 13.998, spawn 20.027, gone 23.999. Seed 777: 10.021 / 14.004 / 20.016 / 24.001 |
| Wall lifetime 4 s | OK. Never alive 4.0 s or more after the start of its spawn frame; always removed at the end of the frame that reaches 4.0 s (worst case one hitch frame, 0.23 s) |
| Wall position | OK. 479 walls, all exactly 120 px from the live player, 32 x 32, fully inside 1280 x 800. 1 check of 480 skipped because all 9 angles failed (player in a corner), which 2.4 allows |
| Player never leaves the arena | OK. x in [14, 1266], y in [14, 786], finite, on every frame |
| Stun never moves the player | OK. Position identical before and after `resolveWallStun` on every frame; target null after every stun |
| Stun 1.0 s, immunity 1.5 s | OK. On every frame `isStunned()` matched "less than 1.0 s since the stun" and `isImmune()` matched "1.0 to 2.5 s", including hitch frames. Target always null while stunned despite click spam |
| No stun-lock (F4) | OK. Gap between stuns always 2.5 s or more |

## F1 (load only)
The production build loaded once in headless Chrome with a 15 s virtual-time budget, which is past
the first 10 s wall check. Console output: only the Phaser v3.90.0 (WebGL) banner (plus Chrome
extension-registry noise, unrelated to the page). No Uncaught or page errors. The canvas is
1280 x 800, scaled to 1120 x 700. Canvas content was not inspected; the dim spent-wall look is left to V12.

## Criteria

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| V1 | Build, zero TS errors | **PASS** | `npm run build` exit 0 |
| V2 | `npm test` passes, every core class tested | **PASS** | 135/135 in 10 files; `resolveWallStun` has its own file |
| V3 | No phaser import in src/core | **PASS** | grep finds only the config.ts:1 comment |
| V4 | Movement 320 px/s, stops within 2 px (regression) | **PASS** | MovementController.test.ts and Player.test.ts unchanged and passing; config.test.ts pins 320 / 2 |
| V5 | Dash | N/A | Backlog item 6 |
| V6 | 1.0 s stun, frozen in place, 1.5 s immunity, once per wall, no stun-lock | **PASS** | PlayerStun.test.ts: `frame()` asserts position unchanged on every frame (:26); faces/corner/inside (:67); frozen 1.0 s under input (:83); walking in marks spent (:163); walk back over spent wall after immunity, 0 stuns (:173); standing on a default 4 s wall for its whole life = exactly 1 stun with more than 1 s exposed after immunity (:193); 20 s re-targeting into a spent wall = 1 stun (:219); fresh wall stuns again (:232); F4 tests (:246, :264, :286). wallStun.test.ts covers spent skip, one-spent-per-stun, no spend while stunned/immune. StunStatus.test.ts 1.0 / 1.5 s. Probe agrees on 240 stuns |
| V7 | Walls removed after 4 s (F5) | **PASS** | StunWall.test.ts: alive at 3.9 / 3.99 s, expired at 4.0 s (exact 0.5 s steps) and 4.01 s; spent wall still expires at 4 s. PlayerStun.test.ts:358 (no wall older than 4 s, none 14-20 s). Probe: removed at 4.0 s |
| V8 | Tunneling | N/A | Backlog item 4 |
| V9 | Difficulty | N/A | Backlog item 5 |
| V10 | High score | N/A | Backlog item 7 |
| V11 | Player stays in arena (F6) | **PASS** | PlayerStun.test.ts:306 (stun at edges/corners), :324 (600 s fuzz with real v5 spawning, also asserts at most 1 stun per wall); Player.test.ts V11 block. Probe: inside on all 221k frames |
| V12 | Manual play-through | **Needs human** | Checklist below |
| V13 | Every 10 s, first at 10 s, one at a time, 120 px, fully inside | **PASS** | WallSpawner.test.ts: defaults 10 / 120 / 32 / 1 / 8 / 4.0 (:18); due at 10.0 not 9.9 (:29); timeline up 10-14, none at 14.1 / 17.0 / 19.9, up 20-24, 30.1 (:312); default checks never find a live wall (:332); spent-but-alive wall blocks a spawn (:241); skip before any rng call (:217). Ring, fit and retry tests kept. Probe agrees |
| F1 | No crash on load | **PASS (automated, load only)** | See the F1 section |

### Missing-test check (doc 2.3 / 2.4 rules in scope)
Each of these rules has a passing test with the literal doc values: stun on contact (frozen, lose
target, 1.0 s); immunity 1.5 s with walk-off and pass-over; input ignored while stunned (2.1);
32 x 32 wall; check every 10.0 s, first at 10.0 s; 120 px ring, about 83 px clear; fully inside the
arena; 8 retries then skip; no overlap (cap 4); **4.0 s lifetime**; **once per wall (spent, stays
until expiry, cannot stun)**; one at a time with skip before any rng call; v5 timeline 10-14 / 20 s.
Dash into wall belongs to item 6. **No missing tests.**

### Edge cases the tests do not cover (non-blocking)
- **E1:** No unit test runs the full loop with variable frame times and hitches (tests use fixed
  60 fps or chosen steps). The probe covered this and found nothing.
- **E2:** No test checks a stun in the same frame a wall is spawned or expires. Safe by
  construction (step 3 runs before step 4; a wall spawned this frame is first checked next frame;
  an expired wall is filtered at the end of its last frame). The probe covered it implicitly.
- **E3:** The "spent wall drawn dimmer" rendering is not unit-testable (Renderer is Phaser); left to V12.
- **E4:** The lifetime includes the spawn frame (the wall gets `update(dt)` in the frame it spawns),
  so on screen it lasts about one frame less than 4.0 s; after a hitch on the expiry frame it can be
  removed up to one frame late. Neither is visible in play and both match 3.5 step 4 as written.
- **E5 (carry-over):** With the player in a corner a spawn can be skipped (about 7 % from an exact
  corner), giving a 20 s gap. Allowed by 2.4. Seen once in 480 probe checks.

## Bug list
None.

## Notes for the human / architect
- **N1:** The v4 note "standing on a wall gets re-stunned every 2.5 s" is resolved by v5: the probe
  saw 3,729 stunnable frames on spent walls with 0 stuns.
- **N2:** Same as evaluator G3/G4: which wall wins when several unspent walls touch at once, and
  whether a spent wall counts for "no overlap", only matter if the cap goes above 1.

## V12 checklist for the human (v5)
1. Start a run. The player is at the center, and no wall is visible for the first 10 s or so.
2. At about 10 s, one 32 x 32 wall appears about 120 px from the player, fully inside the arena.
3. The wall disappears at about 14 s. There is no wall until about 20 s, then the next appears (then 30 s, 40 s, and so on). Never more than one on screen.
4. Walk into a fresh wall. The player stops exactly where it touched (no pushback), shows the stunned look, and ignores right-clicks for about 1 s.
5. After that stun the wall turns dim/grey (spent).
6. After the 1.5 s immunity, walk back over the dim wall and also stand still on it until it disappears: no further stun.
7. When the next wall appears, touching it stuns again (once), and it then turns dim too.
8. The stunned and immune looks are still readable when the player is drawn over a (dim) wall.
9. Move into edges and corners while walls appear: the player never leaves the arena and no wall is drawn partly outside.
10. Play for a couple of minutes: no freezes and no errors in the browser console.
