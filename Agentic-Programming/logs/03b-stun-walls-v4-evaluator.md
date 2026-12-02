# 03b - Stun walls v4 update - Evaluator report

**Overall verdict: PASS.** There are no blocking issues. Non-blocking notes and doc gaps are listed below.

Evaluated against DEVELOPMENT_DOC.md v4: the v4 row, 2.1, 2.3 (Stun on contact, Stun immunity), 2.4, 2.6 F1/F4/F5/F6/F7, 2.7, 3.2, 3.3, 3.5, 4.3 V3/V6/V7/V11/V13, and section 6 (last item).
The doc was re-read after the coordinator updated it mid-task. 3.3 now shows `+applyStun(wall) bool`, the v4 row says `from` was dropped, and the 2.4 "No overlap" row says it only matters when the cap is above 1.
Inspected:
- `git diff` of DEVELOPMENT_DOC.md, src/core/{config,Player}.ts, src/game/scenes/GameScene.ts and tests/config.test.ts.
- The full text of the untracked src/core/WallSpawner.ts, tests/WallSpawner.test.ts, tests/PlayerStun.test.ts and tests/helpers.ts.
- The unchanged src/core/{StunStatus,CollisionSystem}.ts.

Sanity run only (the Tester owns V1/V2): `npx tsc --noEmit` reports 0 errors, and `npx vitest run` passes 9 files and 113 tests.

## Checks

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Scope (v4 changes to item 3 only) | PASS | File mtimes show that only config.ts, WallSpawner.ts (comment only), Player.ts, GameScene.ts, config.test.ts, WallSpawner.test.ts and PlayerStun.test.ts changed after the v3 evaluation. StunWall, StunStatus, CollisionSystem, Hazard, Renderer, interfaces and the other tests were untouched. No dash, projectile, difficulty or score code was added |
| 2 | v4 values in config (2.3, 2.4) | PASS | config.ts:16-19 `STUN = { duration: 1.0, immunity: 1.5 }`. config.ts:22-29 `WALL.spawnInterval 10.0`, `max 1`, `lifetime 8.0`, `spawnDistance 120`, `size 32`, `maxRetries 8`. These are pinned as literals in tests/config.test.ts:21-28 |
| 3 | Cap and interval configurable, not hard-coded | PASS | WallSpawner.ts:14 and :17 are constructor parameters that default to `WALL.spawnInterval` and `WALL.max`. Logic uses only `this.interval` (:25-26) and `this.maxWalls` (:40). No literal 1 or 10 appears in the logic. Tested by WallSpawner.test.ts:61-65 (interval 3) and :255-265 (cap 4) |
| 4 | One at a time, skip before any rng call (2.4) | PASS | WallSpawner.ts:39-40: expired walls are filtered out, and `null` is returned when `live.length >= maxWalls`, before the loop that calls `rng()` (:43) |
| 5 | Spawn check every 10.0 s, first at 10.0 s (2.4) | PASS | WallSpawner.ts:23-30: the accumulator starts at 0, fires at `elapsed >= interval`, and keeps the remainder. GameScene.ts:33 creates a new spawner in `create()`, so every run starts at 0 |
| 6 | Stun freezes in place, no pushback (2.3, V6) | PASS | Player.ts:68-73: the guard is followed by `stunStatus.stun(wall.stunDuration)` and `stop()`, and `position` is never written. The player does not move while stunned (Player.ts:78), and input is ignored (Player.ts:40, GameScene.ts:38) |
| 7 | No pushback code or config left | PASS | A grep of src for pushback / pushDirection finds only comments saying "no pushback" (config.ts:15, Player.ts:63, GameScene.ts:54). `STUN.pushback` was removed and test-asserted (config.test.ts:23). The Player constructor no longer takes `pushback`/`collision` (Player.ts:20-25). Player no longer imports CollisionSystem or STUN |
| 8 | Signatures (3.3) | PASS | `applyStun(wall: StunSource): boolean` (Player.ts:68) matches the updated `+applyStun(wall) bool`. The only caller is GameScene.ts:60, `applyStun(hit)`. WallSpawner `update(dt): boolean` and `spawn(playerPos, walls, arena, rng): StunWall or null` are unchanged (WallSpawner.ts:23, :38) |
| 9 | SRP (3.2) | PASS | Player lost its geometry code (the old pushDirection), which resolves v3 note N2. It now only holds state and delegates timers to StunStatus. WallSpawner is still timer + placement. GameScene is still wiring only |
| 10 | ISP (3.1, 3.3) | PASS | interfaces.ts is unchanged (mtime 17:24, before item 3). Player still implements IUpdatable, ICollidable and IMovable (Player.ts:15). `StunSource = IStunning & ICollidable` (Player.ts:8) is unchanged |
| 11 | F4: no stun-lock while overlapping | PASS | StunStatus.ts:25 refuses a stun while stunned or immune, and immunity starts only when the stun reaches 0 (:40-42). A player left overlapping the wall is stunned for 1.0 s, then has 1.5 s in which it cannot be stunned. That is enough to walk off: at 320 px/s, 1.5 s is 480 px, against at most 60 px of contact. Tests: PlayerStun.test.ts:148-162 (walks off with 0 stuns), :185-207 (standing on the wall, at least 1.5 s free between stuns, never moved), :209-226 (re-targeting into the wall every frame) |
| 12 | F6: stays in the arena | PASS | applyStun no longer moves the player, so it cannot push the player outside. Player.ts:82 clamps after every update. Tests: PlayerStun.test.ts:229-246 (edge and 4 corners), :248-270 (600 s fuzz with real v4 spawning) |
| 13 | F5: expired walls removed | PASS | GameScene.ts:68-69 updates and then filters every frame. Tests: PlayerStun.test.ts:273-297 (V7: no wall older than 8 s, none in the 8-10 s gap), and StunWall.test.ts is unchanged (expiry at exactly 8.0 s). With max 1, the number of walls is bounded by 1 |
| 14 | F1: no crash or freeze | PASS | No throws were added. The spawn loop is still bounded to 9 attempts, and the skip path returns at once |
| 15 | F7 / 2.7 / V3 | PASS | A case-insensitive grep for phaser in src/core finds only the comment at config.ts:1 ("no Phaser"). There are no imports. rng is passed in (`Math.random` only at GameScene.ts:21), and dt is passed into every core update |
| 16 | Frame order (3.5) | PASS | GameScene.ts:49 input (1), :52 `player.update` (2), :55-61 player vs walls -> `applyStun` when `canBeStunned()` (3), :64-69 wallSpawner -> spawn at the current `player.position` -> `wall.update` -> remove expired (wall part of 4), :72 draw (7). The `from` capture was removed correctly |
| 17 | Tests V6 (doc values) | PASS | PlayerStun.test.ts:57-66 (stop, target null, position equal), :68-82 (faces, corner, overlapping, center inside), :84-105 (frozen for the 1.0 s stun under input, moves after), :117-129 (refused while stunned and immune), :132-146 (walk-in: frozen at first contact and still overlapping). The `frame()` helper (:25-27) asserts the position is unchanged on every stun in every loop test |
| 18 | Tests V13 (doc values, fixed rng) | PASS | WallSpawner.test.ts:18-26 (defaults 10/120/32/1/8), :29-35 (not at 9.9 s, at 10.0 s), :37-43 (not at 3/6/9 s), :45-52 (6 checks in 60 s), :216-221 (skip with 0 rng calls, using a scripted rng that throws if called), :230-238 (a wall with 1 ms left blocks), :245-253 (an expired wall does not block), :302-318 (timeline 10 / 18 / 20 / 28 / 30 s: 8 s up, 2 s gap), :327-333 (a check while a wall is alive skips, and the next spawn is at the first check after expiry), :337-371 (600 s run, max 1). Ring, fit-in-arena and retry tests are kept (:68-174) |
| 19 | Tests V7, V11 | PASS | See rows 12 and 13 |
| 20 | Nothing that should still be tested was dropped | PASS | Only the pushback tests were dropped (10 px distance, push direction, pushback clamp), and v4 makes all of them obsolete. The no-overlap tests are kept with a configured cap of 4 (WallSpawner.test.ts:178-213), which matches the new "only matters if the limit is raised" note in 2.4. The F4, V11 and V7 tests were rewritten, not removed. StunStatus, StunWall, CollisionSystem and Player tests are unchanged |

## Blocking issues
None.

## Non-blocking notes
- **N1 (repeat stuns from one wall):** If the player stands still on an overlapping wall, it is stunned again 1.5 s after each stun ends (1.0 s stunned, 1.5 s free). Over an 8 s wall lifetime that is up to 3-4 stuns. This satisfies F4 as written ("not immediately"), and the test at PlayerStun.test.ts:185-207 pins the behavior. See G1.
- **N2 (float timing):** At 60 fps, the accumulated 1/60 steps can make the 10.0 s check land one frame (about 16 ms) late. The tests use `toBeCloseTo(..., 1)` (WallSpawner.test.ts:51, :305). This is acceptable, because the doc does not define frame-level precision.
- **N3 (weak assertion):** PlayerStun.test.ts:65 `expect(STUN.duration).toBe(1.0)` only re-checks config. The 1.0 s length itself is covered by :84-105 (stunned through 0.95 s, free at about 1.05 s), :202, and StunStatus.test.ts.
- **N4 (manual check for the Tester/human):** The frozen player can now be drawn over the wall. Check in a browser that the stunned/immune look (Renderer, unchanged) is still readable while the player overlaps a wall.
- **N5 (report accuracy):** The test counts in the developer report match the run: WallSpawner 31, PlayerStun 14, config 5, 113 in total.

## Doc gaps (for the human architect)
- **G1 (F4 vs a stationary player on a wall):** v4 deliberately leaves the player overlapping the wall. If the player does not move, it is re-stunned every 2.5 s for as long as the wall lives. Confirm that this is intended, or say that a wall cannot stun the same player twice.
- **G2 (UML carry-over from v3 G6):** 3.3 still omits `Player.isStunned/isImmune/canBeStunned/getTarget` and `CollisionSystem.closestPointOnRect/rectRect`, which the code uses (Player.ts:31-59, CollisionSystem.ts:15, :31).
- **G3 (stale heading):** The 2.4 heading still says "(v3)", but the section now holds v4 rules.
- **G4 (3.5 step 3 wording):** It says "applyStun if not immune". The code also skips the call while stunned (`canBeStunned`), and applyStun refuses in both cases. Consider "if not stunned or immune".
- **G5 (lifetime start frame, carry-over from v3 G7):** A wall spawned in step 4 is ticked in the same frame, so its 8.0 s includes the spawn frame. With 10 s checks this has no visible effect, but it is still not stated.
