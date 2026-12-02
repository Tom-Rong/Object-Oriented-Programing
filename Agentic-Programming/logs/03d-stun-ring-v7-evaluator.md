# 03d: Stun ring (v7), evaluator report

Checked against: DEVELOPMENT_DOC.md (current working copy, v7, after the architect closed developer gaps 1-6)
Developer report: logs/03d-stun-ring-v7-developer.md
Diff: uncommitted changes against HEAD f6e3c8d (`git diff HEAD`)

## Verdict: **PASS**

No blocking issues. Two minor non-blocking notes and three doc gaps are listed below.

## Checks

| # | Check | Result | Notes |
|---|---|---|---|
| 1 | Scope | PASS | Only the ring cage, arming, the ring Bounds kind, `circleRing`, config, spawner, `resolveWallStun`, the GameScene call site and Renderer ring drawing changed. No dash, difficulty or score work. Removing `rectRect` follows from v7 (its only caller, wall placement, is gone). |
| 2 | SRP (3.2) | PASS | StunWall: static ring that stuns and expires (arming is part of "stuns"). WallSpawner: when to spawn + create the ring on the player, no geometry or rng. CollisionSystem: geometry only. `resolveWallStun`: step 3 wiring only. Renderer: drawing only (flash derived from `wall.age`, no state change). |
| 3 | ISP (3.1, 3.3) | PASS | `interfaces.ts` only extends the `Bounds` union with the ring member `{ kind: "ring"; x; y; r; thickness }`, verbatim from 3.1. No interface added or changed. StunWall still `extends Hazard implements IStunning, IUpdatable` (src/core/StunWall.ts:15). |
| 4 | Signatures (3.3 UML) | PASS | StunWall: `radius`, `thickness`, `stunDuration`, `armTime`, `age` (getter), `remaining`, `spent`, `isArmed()`, `update(dt)`, `isExpired()`, `markSpent()`, `getBounds(): RingBounds` all present (src/core/StunWall.ts:16-81). WallSpawner: `update(dt): boolean`, `spawn(playerPos, walls): StunWall or null` (src/core/WallSpawner.ts:32). CollisionSystem: `circleCircle`, `circleRect`, `circleRing(c, ring)`, `sweptCircleCircle(aStart, aEnd, bStart, bEnd, rSum)`. Public `closestPointOnRect` is not in the UML but predates this revision and is unchanged (doc gap 3). |
| 5 | Rules (2.3, 2.4) | PASS | src/core/config.ts WALL = ringRadius 150, thickness 8, spawnInterval 10.0, armTime 0.3, lifetime 4.0, max 1. Spawn = copy of the player center, no rng, no edge fit, no retries (src/core/WallSpawner.ts:32-36). One at a time: null while `live >= maxWalls`. Touch rule `abs(hypot - r) <= c.r + thickness/2` (src/core/CollisionSystem.ts:37-40) is exactly the doc formula. `isArmed()` is `age >= armTime` (src/core/StunWall.ts:58-60) as in 2.4. Warning counts toward lifetime (`elapsed` and `remaining` advance in the same `update`). Flash toggles every 0.06 s of `wall.age`: visible in even slots, hidden in odd, solid once armed (src/game/Renderer.ts:20, 53), 3 visible blinks in 0.3 s. Stun still freezes in place (Player.applyStun unchanged). |
| 6 | 3.5 steps 3-4 | PASS | Step 3: `w.isArmed() && !w.spent && circleRing(...)` (src/core/wallStun.ts:21). Step 4: `wallSpawner.spawn(this.player.position, this.walls)`, then `wall.update(dt)` for every wall, then expired walls removed (src/game/scenes/GameScene.ts:85-90). |
| 7 | Failure conditions F1-F7 | PASS | F4: arming is an extra gate in front of the stunned/immune gate, so it can only remove stuns; immunity and once-per-wall unchanged. F5: walls still removed on expiry; arming does not extend life. F6: clamping unchanged; a ring past the edge never moves the player. F1: no new throw paths; `hypot` is fine at d = 0. F2/F3 untouched. F7: row 8. |
| 8 | Architecture (2.7, V3) | PASS | `grep -r "phaser" src/core` returns nothing. WallSpawner takes no `rng`; the GameScene `rng` is still used by the projectile Spawner (src/game/scenes/GameScene.ts:81), so it is not dead. Core reads no clock; the Renderer flash uses `wall.age`, not scene time. |
| 9 | Tests (V6, V13) | PASS | 233/233 pass (`npx vitest run`), `tsc --noEmit` clean. See "Test quality". |

## Specific checks requested

### circleRing math
- Matches the 2.4 Touch rule exactly. Ring center: `abs(0 - 150) = 150 > 18`, no hit (open inside).
- Inside: d in [132, 150] gives `150 - d <= 18`. Outside: d in [150, 168] gives `d - 150 <= 18`. Both hit; d < 132 and d > 168 do not.
- Exact boundary: `<=` makes 132 and 168 hits. Tests assert 132 / 168 true and 131.99 / 168.01 false on both sides, plus exact Pythagorean diagonals (135, 130, 165, 170) so `hypot` returns exact integers and boundary asserts are not float-fragile.
- A 50/20 ring (limit 24) proves r and thickness are read from the bounds, not hard-coded.

### Arming in the real GameScene frame order
F0: step 2 moves the player, step 3 runs (no ring yet), step 4 spawns the ring on the post-move position and immediately calls `wall.update(dt0)`, so age = dt0. In Fn, step 2 moves the player by dt_n, then step 3 sees age = dt0 + ... + dt_(n-1).
- 60 fps: first armed at step 3 of F18 (verified in node that eighteen 1/60 steps sum to exactly 0.3, so `>= 0.3` is true on frame 18). The player has then moved for F1..F18 = 96 px < 132 px, so it cannot touch the band while the ring is arming, nor cross it unseen.
- Variable frames (0.05 s cap): travel up to the first armed check is at most 0.3 s + one capped frame = 0.35 s = 112 px < 132 px. The guarantee always holds.
- tests/PlayerStun.test.ts:365 reproduces this order (wall update before each step 2-3, equivalent to GameScene updating at the end of step 4) and asserts the player stays inside 132 px on every arming frame and is stunned only after arming. The fuzz test (tests/PlayerStun.test.ts:432) uses the exact GameScene order with real spawning.

### Removed config keys / rng parameters
- `size`, `spawnDistance`, `maxRetries` are gone from WALL; no references left in `src` or `tests` (grep); tests/config.test.ts asserts they are absent.
- WallSpawner no longer imports CollisionSystem, `ArenaSize` or `RectBounds`; constructor is `(interval, maxWalls)`. `ArenaSize` is still used by Player / Projectile / projectileSteps; `ARENA` still used in GameScene.
- `rectRect` and its tests removed. `circleRect` + `closestPointOnRect` have no production caller, but the UML still lists `circleRect` and section 6 keeps it as an open question, so keeping them is correct per the doc.

### Test quality
Meaningful, not just renumbered:
- Open inside never stuns over 4 s of movement; walking out (inside contact) and walking in (outside contact) freeze within one frame step of 132 / 168 px; an arming ring on the band neither stuns nor gets spent; the stun lands on the first armed frame (18 or 19); an arming ring is skipped in favour of an armed one; the off-screen arc of a corner ring is unreachable while its on-screen arc still stuns; a projectile crosses the band exactly twice without changing the ring.
- Weak spots (non-blocking): `expect(hit.isArmed()).toBe(true)` in the fuzz (tests/PlayerStun.test.ts:450) is tautological given the filter in `resolveWallStun`; the meaningful arming assertion is tests/PlayerStun.test.ts:377. The Renderer flash has no unit test (Phaser layer, consistent with 2.7); it must be checked by eye in V12.

## Minor notes (non-blocking)
1. Stale comment: src/game/scenes/GameScene.ts:75 still says "Player vs walls that are not spent". Behavior is correct (the arming filter is in `resolveWallStun`), but the comment should say "armed and not spent" to match doc 3.5 step 3.
2. Fuzz tautology at tests/PlayerStun.test.ts:450 (see above).

## Doc gaps (for the human architect)
1. 3.2 vs 3.5 for `resolveWallStun`: 3.2 says "finds the first non-spent wall touching a stunnable player"; 3.5 step 3 says "armed and not spent". Code follows 3.5. Suggest adding "armed" to 3.2.
2. What "0.3 s after it spawns" counts: because 3.5 step 4 updates every wall, including the one just spawned, the dt of the spawn frame is counted in `age`. In real time this still gives exactly 0.3 s from the spawn frame to the first armed check, and player travel in that window is 96 px at 60 fps (max 112 px with the 0.05 s cap), so the 2.4 guarantee holds. The doc could state that a new wall is updated in its spawn frame so this is clearly intentional.
3. Public members outside the UML: `CollisionSystem.closestPointOnRect` and the WallSpawner readonly constructor fields `interval` / `maxWalls` are not in 3.3. They predate v7 and were accepted before. If the section 6 circleRect question is resolved by dropping it, `closestPointOnRect` goes too.
