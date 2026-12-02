# 03d: Stun ring (v7), developer report

## Task
Revision 03d of backlog item 3 (stun walls), per DEVELOPMENT_DOC.md v7. The stun wall is now a ring
(cage) centered on the player's position at spawn time. A mid-task architect change (doc v7 follow-up)
raised the radius from 120 px to 150 px and added a 0.3 s arming warning. Both are implemented.

Doc sections covered: v7 version row, 2.3 (Stun walls / Stun on contact), 2.4 (rewritten, with
Warning (arming)), 3.1 (`ring` Bounds kind), 3.2, 3.3 UML (StunWall, WallSpawner, CollisionSystem),
3.5 steps 3 and 4, 4.3 V13.

## Plan
- Add the `ring` Bounds kind, `RingBounds` and `CollisionSystem.circleRing`.
- Update WALL config: ringRadius 150, thickness 8, armTime 0.3. Remove size, spawnDistance and maxRetries.
- StunWall becomes a ring with arming. WallSpawner.spawn(playerPos, walls) uses no rng and no retries.
  resolveWallStun checks only walls that are armed and not spent.
- GameScene uses the new spawn call. Renderer draws the band and flashes the ring while it is arming.
- Rewrite the affected tests, remove tests for rules that no longer exist, add circleRing and arming tests.

## Files changed
| File | Doc section | Change |
|---|---|---|
| src/core/interfaces.ts | 3.1 | Added `{ kind: 'ring'; x; y; r; thickness }`, exactly as in the doc |
| src/core/config.ts | 2.4 | `WALL = { ringRadius: 150, thickness: 8, spawnInterval: 10.0, armTime: 0.3, lifetime: 4.0, max: 1 }`. Removed `size`, `spawnDistance`, `maxRetries` |
| src/core/CollisionSystem.ts | 2.4 touch rule, 3.3 | Exported `RingBounds`. Added `circleRing(c, ring)`: `abs(hypot(c - center) - ring.r) <= c.r + ring.thickness / 2`. Removed `rectRect`, which was used only by the old wall placement and is not in the UML. Kept `circleRect` and its helper `closestPointOnRect` because the UML still lists `circleRect` and `rect` is still a Bounds kind (no production caller now) |
| src/core/StunWall.ts | 3.2, 3.3, 2.4 | Ring with `radius` and `thickness`. `getBounds()` returns `RingBounds`. Added `armTime`, a read-only `age` and `isArmed()` (`age >= armTime`). Constructor: `(center, radius, thickness, lifetime, stunDuration, armTime)`, all defaulted from config. remaining/spent/markSpent/update/isExpired unchanged |
| src/core/WallSpawner.ts | 2.4, 3.3 | `spawn(playerPos, walls): StunWall \| null`. Returns null while `maxWalls` live walls exist. Otherwise returns a ring centered on a copy of `playerPos`. No rng, no arena-fit check, no retries, no CollisionSystem dependency. Constructor is now `(interval, maxWalls)` |
| src/core/wallStun.ts | 3.5 step 3 | Uses `circleRing` and only considers walls that are `isArmed() && !spent` |
| src/game/scenes/GameScene.ts | 3.5 step 4 | `wallSpawner.spawn(player.position, walls)`. Projectiles still use rng |
| src/game/Renderer.ts | 2.4 wall shape and warning | The ring is drawn as a stroke of band width centered on r (covering 146 to 154), with thin edge lines. The inside gets a 5% tint. Purple when live, grey and dimmer when spent, same fade as before. While arming, the ring is hidden in odd 0.06 s slots of `wall.age`, so it flashes driven by the wall's own age (not the clock). Once armed it is drawn solid |

## Tests
Before: 207 tests in 14 files. After: 233 tests in 14 files. All pass.

| File | Before | After | Notes |
|---|---|---|---|
| CollisionSystem.test.ts | 24 | 33 | Removed rectRect tests (3). Added circleRing: center (no touch), open inside up to 131.99 px, touch from inside at 132, touch from outside at 168, on the band, exact boundary 18 vs 18.01 px from the band middle (both sides), exact Pythagorean-triple diagonals, far outside, configurable r/thickness, and a ring partly outside the arena (corner) |
| StunWall.test.ts | 13 | 22 | Ring bounds at 150/8, configurable params, getBounds returns a copy. Arming: not armed at spawn, 0.29 s not armed, exactly 0.3 s armed, 60 fps frames (17 not armed, 19 armed), warning counts toward the 4 s lifetime (3.7 s left), non-positive dt ignored, armTime 0, read-only age |
| WallSpawner.test.ts | 32 | 23 | Removed rng-angle, arena-fit, retry and rect-overlap tests. Added: spawn arity 2, centered on the player anywhere, copies the position (does not follow), deterministic, new ring is arming, rings at edges and corners extend past the arena and are not skipped. Kept the timing, one-at-a-time and timeline tests. The long simulated run now expects 60/60 spawns |
| wallStun.test.ts | 9 | 17 | Ring touch from inside, from outside, and 18.01 px misses. Arming: no stun or spend while arming on the band, no stun at 0.29 s then a stun at 0.3 s, exact 0.3 s boundary, first armed frame at 60 fps, arming ring skipped in favour of an armed one |
| PlayerStun.test.ts | 19 | 25 | All cases moved to ring geometry (132 to 168 px touch zone). New tests: the open inside never stuns, walking into the ring from outside, no stun while arming then a stun right after, a ring spawned by WallSpawner cannot be reached during the warning (96 px < 132 px), the clamped player cannot reach the off-screen arc of a corner ring. Fuzz and V7 removal use the new spawn signature and assert that stuns come only from armed rings |
| config.test.ts | 7 | 10 | New WALL values, removed keys are absent, clear space 132 px, 96 px warning travel < 132 px |
| projectileSteps.test.ts | 23 | 23 | "Projectiles pass over walls" now uses an armed ring at (640, 400). The projectile starts at x 300 and must cross the band exactly twice (enter and exit), unchanged, with the wall unchanged, for both live and spent rings |

## Build/test result
- `npm test`: PASS, 233/233 tests in 14 files.
- `npm run build` (`tsc --noEmit && vite build`, tsc covers `src` and `tests`): PASS, 0 TypeScript errors. Vite's usual chunk-size notice for Phaser is unchanged.
- V3: no `phaser` import in `src/core` (grep).

## Design issues / doc gaps (doc not edited)
1. **StunWall members beyond the UML.** The 3.3 UML lists `+isArmed()` but not `armTime` or `age`. I added a public `readonly armTime` and a read-only `age` getter. The Renderer needs `age` to flash "driven by the wall's elapsed time". Please add them to the UML or say how the Renderer should get the age.
2. **Arming boundary with frame sums.** "Armed once 0.3 s has passed" is implemented as `age >= 0.3`, so exactly 0.3 s counts as armed. At 60 fps, 18 × (1/60) can sum to slightly under 0.3 in floating point, so the ring arms on frame 18 or 19 (up to one frame late). The tests allow that. The doc has no tolerance rule.
3. **Stale wording in 2.4 "One at a time".** It still says the spawn is skipped "before any `rng` call", but spawn no longer uses rng.
4. **Flash rate not specified.** The doc only says "flashes quickly". I chose 0.06 s on/off slots (inside the coordinator's 0.05 to 0.075 s range), which gives 3 visible blinks in 0.3 s. Please confirm.
5. **Dash into a ring (item 6).** 2.3 "Dash into wall: cut short at the wall" was written for a square. For a ring, a dash can cross the band from inside or outside, and a 150 px dash from the center goes past the band entirely. Item 6 needs a rule for where the dash stops (for example the first point on the path within 18 px of the band middle) and whether an arming or spent ring blocks it.
6. **Leftover rect geometry.** `circleRect` and `closestPointOnRect` have no production caller now. They are kept and tested only because the UML lists `circleRect` and `rect` is still a Bounds kind. If the architect drops them from the UML, they and their tests can be removed.
7. **Default values to confirm.** The v7 row still lists band width and "ring may extend past the arena edge" as to be confirmed. Both are implemented as written.
