# 03 - Stun walls - Tester report

**Overall verdict: PASS** (every criterion that applies passes; V12 needs the human)

Tested against DEVELOPMENT_DOC.md v3: 2.1, 2.3, 2.4, 2.6, 3.5 and 4.3. I read
logs/03-stun-walls-developer.md, logs/03-stun-walls-evaluator.md (PASS) and the earlier tester
reports 02 and 02b. I did not edit any source, test or doc file. Throwaway probe files (a Vitest
probe, the headless browser profile and its output) are in the session scratchpad, not the repo.

## Commands and results

| Command | Result |
|---|---|
| `npm install` | Skipped because `node_modules` is already present |
| `npm run build` (`tsc --noEmit && vite build`) | PASS, exit 0. tsc reported 0 errors. vite v6.3.5 transformed 20 modules and wrote `dist/index.html` (0.57 kB) and `dist/assets/index-BwLVs1f9.js` (1,489.93 kB, gzip 342.86 kB) in 4.69 s. Only the existing Phaser chunk-size warning |
| `npm test` (`vitest run`, v3.2.4) | PASS. 9 of 9 files and 105 of 105 tests passed (about 0.8 s) |
| grep of `src/core` for phaser imports/requires (case-insensitive) | No matches (exit 1) |
| Throwaway Vitest probe in the scratchpad (imports `src/core` by absolute path) | 5 of 5 probes ran, see "Probe results" |
| `npx vite preview --port 4791 --strictPort` | HTTP 200. Stopped with taskkill afterwards; port 4791 confirmed free |
| Headless Chrome `--headless=new --virtual-time-budget=4500 --window-size=1280,800 --dump-dom --enable-logging=stderr` (20 s timeout) | Exit 0, run once. No headless Chrome process left over |

I did not take any timing or animation measurements.

### Test counts per file
| File | Tests |
|---|---|
| tests/CollisionSystem.test.ts | 13 |
| tests/Entity.test.ts | 3 |
| tests/MovementController.test.ts | 7 |
| tests/Player.test.ts | 25 |
| tests/PlayerStun.test.ts | 14 |
| tests/StunStatus.test.ts | 9 |
| tests/StunWall.test.ts | 6 |
| tests/WallSpawner.test.ts | 23 |
| tests/config.test.ts | 5 |
| **Total** | **105** |

(The developer report lists CollisionSystem 14 and WallSpawner 21; the real counts are 13 and 23,
as the evaluator also noted. The total of 105 is correct.)

## Criteria

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| V1 | Build, zero TS errors | **PASS** | See above |
| V2 | Tests pass, every `src/core` class has tests | **PASS** | 105/105. Entity, MovementController, Player (plus PlayerStun), StunStatus, StunWall, WallSpawner and CollisionSystem each have a test file. `Hazard` (abstract) is covered through StunWall.test.ts (is a Hazard and an Entity). config.ts has config.test.ts. interfaces.ts holds only types |
| V3 | No `phaser` import in `src/core` | **PASS** | grep finds nothing |
| V4 | Movement 320 px/s, stops within 2 px | **PASS** | Unchanged tests still pass: MovementController.test.ts (default 320, 2 px), Player.test.ts V4 block (7 tests), config.test.ts literal 320 |
| V5 | Dash | N/A | Backlog item 6 |
| V6 | 1.0 s stun, 10 px pushback, 1.5 s immunity, no stun-lock (F4) | **PASS** | Literals: config.test.ts (`STUN` 1.0 / 10 / 1.5), StunStatus.test.ts default immunity 1.5, StunWall.test.ts stunDuration 1.0. Behaviour: StunStatus.test.ts (1.0 s stun then 1.5 s immunity, exact and 60 fps, carry-over, refuse while stunned/immune); PlayerStun.test.ts:43-53 (stop, target lost, exactly 660 = 670 - 10), :55-79 (top face, corner diagonal distance 10, from-inside, degenerate), :81-108 (input ignored, no motion), :110-121 (no second stun/push), :124-136 (walk-in contact), :138-157 (immune walk-over, re-stun after), :159-183 (F4: at least 1.5 s between stuns while standing on a wall). Probe confirms with variable dt |
| V7 | Walls removed after 8 s (F5) | **PASS** (walls part; projectile part is item 4) | StunWall.test.ts lifetime block (not expired at 7.9 s, expired at 8.0 s with exact steps and 60 fps, remaining never negative); PlayerStun.test.ts:234-255 (no wall in the 3.5 loop longer than 8 s). Probe: max wall age 7.99 s over 5 x 10 min runs |
| V8 | No tunneling | N/A | Backlog item 4 |
| V9 | Difficulty | N/A | Backlog item 5 |
| V10 | High score | N/A | Backlog item 7 |
| V11 | Player stays in the arena (F6), also after pushback | **PASS** | Player.test.ts V11 block (unchanged, passes); PlayerStun.test.ts:187-193 (left edge clamp), :195-207 (all four corners), :209-231 (5 min seeded fuzz with spawning and stuns, checked every frame). Probe: 5 x 10 min with variable dt (1/144 to 1/20 s plus 0.25 s spikes) never left [14, 1266] x [14, 786] |
| V12 | Manual play-through | **Needs human** | Checklist below |
| V13 | Walls every 3 s, 120 px, fully inside, no overlap, max 4, skip after retries | **PASS** | Literals in WallSpawner.test.ts:18-26 and config.test.ts. Timing :29-51 (due at exactly 3.0 s, 10 in 30 s, long-frame catch-up). Position: 120 px at the rng angle (4 directions and 100 angles), about 83 px clear. Arena: left edge, half-outside, both corners, flush edge accepted. Retries: null after exactly 9 rng calls, success on the 8th retry, no 10th try. Overlap: full, partial, shared edge allowed, skip when all overlap. Max 4: skip without rng, spawn at 3, expired not counted. 10 min seeded run at edges/corners. Probe with variable dt: every spawn 120 px from the live player position, fully inside, no overlap |
| F1 | No crash on load | **PASS (automated, load only)** | Production build loaded in headless Chrome with a 4.5 s virtual-time budget. The only console line was the Phaser v3.90.0 (WebGL) banner; no Uncaught or page errors. I could not confirm from the DOM dump that a wall had actually spawned (canvas content is not visible), so wall spawning in a real browser is left to V12 |

### Missing-test check (doc 2.3 / 2.4 rules in scope)
Stun on contact (stop, lose target, 1.0 s, 10 px), immunity 1.5 s with pass-over, input ignored
while stunned (2.1), wall 32x32, interval 3.0 s / first at 3.0 s, 120 px ring, about 83 px clear
space, fully inside, 8 retries then skip, no overlap, 8.0 s lifetime, max 4: each has a passing
test with literal values. Dash into wall belongs to item 6. **No missing tests.**

## Probe results (throwaway, not in the repo)
1. **Variable-dt 3.5 loop**, 5 seeds x 10 min, random targets including off-arena: 86-110 stuns
   and about 346 spawns per run, 0-1 skipped spawn, max 3 walls alive, max wall age 7.99 s,
   shortest stun 1.000 s, all rules held. The gap between a stun end and the next stun, measured
   at frame boundaries, was at least 1.463 s. That is 1.5 s minus less than one frame, because the
   stun ends mid-frame and the leftover time is taken off the immunity. In game time it is 1.5 s.
2. **Pushback at low fps (evaluator N5):** walking into a wall at 60 and 30 fps ends not touching
   (x = 664.67). At 20 fps the player ends at x = 670 and is **still touching** the wall after
   the 10 px push. Immunity still prevents stun-lock.
3. **Pushback at an arena edge:** a player at x = 14 touching a wall spanning x 28..60 is pushed
   left, clamped back to 14, and **stays touching** the wall (the push is effectively 0 px). Not
   F6 and not F4 (the 1.5 s immunity still applies), but the literal 10 px push is not met there.
   The existing test PlayerStun.test.ts:187-193 asserts this clamp as intended.
4. **Push next to an adjacent wall** (two walls sharing an edge): no unexpected contact.
5. **NaN dt:** Player.update(NaN) makes the position NaN, and StunWall.update(NaN) makes
   remaining NaN so the wall never expires. Phaser never passes NaN, so this is only a
   robustness note (carried over from the earlier N4: no NaN guard or dt cap).

## Bug list
None blocking. Non-blocking notes for the Developer and the architect:
1. **Pushback at the arena edge or corner can be 0 px and leave the player touching the wall.**
   Steps: create a StunWall centered at (44, 400) and a Player at (14, 400), then call
   applyStun(wall, from = (14, 400)). Expected (doc 2.3, literal reading): pushed 10 px away from
   the wall. Actual: the player stays at x = 14 and still touches the wall. Doc gap G4 (fixed move
   or move until clear, and what to do when clamped) should decide this.
2. **At frame times over about 31 ms (below about 32 fps) the 10 px push may not separate the
   player from the wall** (probe at 20 fps: x = 670, still touching). Same doc gap G4. Harmless for F4.
3. **The max-4 cap never triggers in play** (at most 3 walls seen in every run), which confirms G1.
4. **No NaN guard** in Player.update and StunWall.update (a NaN wall never expires, which would
   be F5 if NaN ever reached it). Low priority.
5. Untested edge: the GameScene wiring is checked only through the frame() copy in
   PlayerStun.test.ts, so drift between that helper and GameScene.update would not be caught.

## V12 checklist for the human (stun walls)
1. Run `npm run dev` and stand still. The first wall appears about 3 s in, then one every 3 s,
   each about 120 px from the player (a clear gap around the player), never on top of it.
2. Each wall fades during its last second and disappears about 8 s after it appeared. There are
   never more than 3-4 walls on screen.
3. Walk into a wall. The player stops at once, turns yellow with an outer ring, and is pushed a
   small step (about 10 px) back toward where it came from.
4. While yellow (about 1 s), right-clicks are ignored. The player does not move and does not
   remember the click afterwards.
5. After the stun the player is see-through for about 1.5 s and can walk straight over walls
   without being stunned. After that, touching a wall stuns again.
6. Stand still on a wall after immunity ends. You are stunned at most once every 2.5 s or so,
   never permanently locked.
7. Go to each edge and each corner and wait. Walls appear only on the open side, always fully
   inside the arena border, never overlapping each other.
8. Get stunned by a wall right next to an edge or corner. The player never leaves the arena
   (it may stay touching the wall there, see bug note 1).
9. Watch the DevTools console during a few minutes of play. There should be no errors.
