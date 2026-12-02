# 03 - Stun walls - Developer report

## Task
Backlog item 3 (doc section 5): `StunWall`, `WallSpawner`, `StunStatus`, wall collision and stun.
Doc sections: 2.1 (movement input ignored while stunned), 2.3 (stun on contact, stun immunity,
arena bounds), 2.4 (wall spawning), 2.6 F4/F5/F6/F7, 2.7, 3.1-3.3 (Hazard, StunWall, StunStatus,
WallSpawner, CollisionSystem, Player `applyStun`), 3.5 steps 1-4 and 7 (the wall parts),
4.3 V6, V7 (walls), V11, V13.

## Plan
- Add the 2.3/2.4 constants to `config.ts` (`STUN`, `WALL`).
- Core: abstract `Hazard`, `StunWall`, `StunStatus`, `WallSpawner`, and `CollisionSystem`
  (circle-rect only, plus a rect-rect helper for wall placement). `Player` composes `StunStatus`
  and gains `applyStun(wall, from)`.
- Game: wire `WallSpawner` and the walls into `GameScene` in the 3.5 order; draw walls and the
  stun/immune look in `Renderer`; ignore movement input while stunned.
- Vitest tests for each new core class (V6, V7, V13, circleRect edge cases, V11 after pushback).

## Files changed
| File | Doc section |
|---|---|
| `src/core/config.ts` | 2.3: `STUN = { duration 1.0, pushback 10, immunity 1.5 }`; 2.4: `WALL = { size 32, spawnInterval 3.0, spawnDistance 120, maxRetries 8, lifetime 8.0, max 4 }` |
| `src/core/Hazard.ts` (new) | 3.2/3.3: abstract `Hazard extends Entity implements ICollidable`, abstract `getBounds()` |
| `src/core/StunWall.ts` (new) | 3.2/3.3, 2.3, 2.4: `StunWall extends Hazard implements IStunning, IUpdatable`; `w`, `h`, `stunDuration`, `remaining`, `update(dt)`, `isExpired()`; 32x32, 8.0 s lifetime, 1.0 s stun |
| `src/core/StunStatus.ts` (new) | 3.2/3.3, 2.3, F4: `isStunned()`, `isImmune()`, `stun(duration)`, `update(dt)`; 1.5 s immunity starts when the stun ends |
| `src/core/WallSpawner.ts` (new) | 3.2/3.3, 2.4: `update(dt): boolean`, `spawn(playerPos, walls, arena, rng): StunWall \| null` |
| `src/core/CollisionSystem.ts` (new) | 3.2/3.3: `circleRect(c, r)`, plus `closestPointOnRect` and `rectRect` helpers. `circleCircle` and `sweptCircleCircle` are left for backlog item 4 |
| `src/core/Player.ts` | 3.2/3.3, 2.1, 2.3: composes `StunStatus`; `applyStun(wall, from)`, `isStunned()`, `isImmune()`, `canBeStunned()`; `update` = stun timers, then movement (skipped while stunned), then clamp; `setTarget` ignored while stunned |
| `src/game/Renderer.ts` | 3.2, 2.5 item 5: draws walls as 32x32 squares (fading out in the last second); player yellow with an outer ring while stunned, translucent while immune |
| `src/game/scenes/GameScene.ts` | 3.5: (1) input, ignored while stunned; (2) `player.update`; (3) player vs walls with `circleRect` -> `applyStun` if it can be stunned; (4) `wallSpawner.update`/`spawn` with `Math.random`, `wall.update(dt)`, remove expired walls; (7) draw |

No Phaser import in `src/core` (grep checked). `src/core/interfaces.ts` was not changed.

## Decisions (where the doc leaves a choice)
- **Rect bounds origin.** `Bounds` `{ kind: 'rect', x, y, w, h }` uses **x/y = top-left corner**.
  `StunWall.position` (from `Entity`) is the wall **center**, which matches 2.4 ("wall center at
  ... 120 px"). `StunWall.getBounds()` is typed as the rect variant (a narrower return type, so it
  still satisfies `ICollidable`).
- **Meaning of `from` in `applyStun(wall, from)`.** `from` is the player's position **at the
  start of the frame, before movement**, i.e. the side the player came from. The pushback
  direction goes from the wall's closest point to `from`. Fallbacks: if `from` is on or inside the
  wall (e.g. immunity ran out while the player was over a wall), use wall center -> `from`; if
  that is zero, use wall center -> current position; last resort straight up (0, -1). The
  player is moved 10 px from its **current** position in that direction and then clamped to the
  arena (F6). `GameScene` saves `from` before `player.update(dt)`.
- **`applyStun` wall type.** It takes `IStunning & ICollidable` (exported as `StunSource`), so
  `Player` depends on the capabilities, not on `StunWall` (ISP). It returns `boolean` (true when a
  stun was applied); the UML gives no return type.
- **No stun extension and no stun-lock.** `StunStatus.stun()` and `Player.applyStun()` do nothing
  while stunned or immune, so touching a wall while already stunned does not reset the timer or
  push again. `isImmune()` is true only in the 1.5 s after a stun, not during it. Time left over
  in the frame where the stun ends is taken off the immunity, so long frames stay exact.
- **Contact.** `circleRect` counts touching (distance == radius) as contact. `rectRect` does not
  count rects that only share an edge as overlapping (shared edges are allowed for walls).
- **Retries.** "Retry up to 8 random angles" = 1 first angle + up to 8 retries = at most 9 rng
  calls, then skip. When the wall cap is reached the spawn is skipped **before** any rng call.
- **Expired walls** passed to `spawn` do not count toward the cap or the overlap check (in
  `GameScene` they are already removed, so this only matters for direct callers).
- **Spawn timer.** `update(dt)` keeps the time left over, so a long frame does not lose a spawn:
  it returns true again on the next frame (one spawn per frame at most).
- **Movement input while stunned** is blocked in two places: `Player.setTarget` ignores it (the
  rule lives in core and is tested), and `GameScene` also skips the call.
- **Rect-rect test in `CollisionSystem`.** The task said "only circleRect (and any helper it
  needs)". I also put the wall placement overlap test (`rectRect`) in `CollisionSystem` instead of
  `WallSpawner`, because 3.2 gives all geometry to `CollisionSystem`. This adds a method that the
  UML does not list.

## Tests added
105 tests in 9 files (was 38 in 4).
- `tests/CollisionSystem.test.ts` (14): `closestPointOnRect`; `circleRect` with center inside,
  edge overlap, exact touch = hit, just outside = miss, true corner distance (inside the grown box
  but past the corner = miss, exact 10 px corner distance = hit), circle containing the rect, a
  zero-size rect, player vs 32x32 wall; `rectRect` overlap/containment, shared edge/corner = no
  overlap, separated.
- `tests/StunStatus.test.ts` (9), V6/F4: 1.0 s stun then 1.5 s immunity (exact steps and 60 fps),
  carry-over into immunity, one big frame, refuses stun while stunned (timer not reset) and while
  immune, can stun again after immunity, zero duration / non-positive dt, custom immunity.
- `tests/StunWall.test.ts` (6), V7: is a `Hazard`/`Entity`, unique ids, 32x32 centered bounds
  (top-left origin), 1.0 s stun, 8.0 s lifetime; not expired at 7.9 s, expired after 8 s (60 fps
  and exact 0.5 s steps), `remaining` never negative.
- `tests/WallSpawner.test.ts` (21), V13 with scripted/seeded rng: doc values; due at exactly 3.0
  s and not before; 10 spawns in 30 s at 60 fps at ~3, 6, 9 s...; long-frame catch-up; center at
  120 px at the rng angle (4 directions and 100 angles); ~83 px of clear space; retry when outside
  the arena (left edge, half-outside wall, top-left and bottom-right corners); a wall flush with
  the arena edge is accepted; null after 9 failed attempts (exactly 9 rng calls), success on the
  8th retry, no 10th attempt; overlap retry (full and partial), shared edge allowed, skip when
  all overlap; skip at 4 walls without using the rng, spawn at 3, expired walls not counted;
  a 10-minute seeded simulation with the player at edges and corners checking all rules on every
  spawn.
- `tests/PlayerStun.test.ts` (14), V6/V7/V11/F4/F6, using a `frame()` helper that copies
  `GameScene` steps 2-3: `applyStun` stops, clears the target, stuns, pushes exactly 10 px (left
  face, top face, corner diagonal, `from` inside the wall, degenerate case); move input ignored
  and no movement while stunned; stunned for ~1.0 s then immune; no second stun or pushback while
  stunned or immune; walking into a wall stuns on contact and ends up not touching; an immune
  player walks over a wall, and after immunity walking back in stuns again (pushed to the side
  it came from); no stun-lock while standing on a wall (each stun ~1.0 s, at least 1.5 s between
  stuns); V11: pushback toward the left edge and into all 4 corners stays clamped; 5-minute
  seeded fuzz with real spawning, random targets (also outside the arena) and stuns never leaves
  the arena and never has more than 4 walls; V7: in the 3.5 loop no wall stays in the list
  longer than 8 s.
- `tests/config.test.ts` (+2): the `STUN` and `WALL` doc literals.
- `tests/helpers.ts`: seeded rng (mulberry32), scripted rng with a call counter, `dist`.

## Build/test result
- `npm run build`: **pass** (tsc no errors, vite build OK; the existing Phaser chunk-size warning
  is unchanged).
- `npm test`: **pass**, 9 files, 105 tests.
- Not checked in a browser by me. Manual check suggested: walls appear every 3 s around the
  player, fade and vanish after 8 s, touching one turns the player yellow for 1 s with a small
  pushback, then it is translucent for 1.5 s and can walk over walls.

## Design issues
1. **The 4-wall cap can never be reached with the current numbers.** Walls live 8.0 s and spawn
   every 3.0 s, so at most ceil(8 / 3) = 3 walls are alive at once (the one from t is gone at
   t + 8, before the spawn at t + 9). The cap is implemented and tested by passing 4 walls in
   directly, but in play it never triggers. If the designer wants up to 4 walls, the lifetime
   must be over 9 s or the interval under 2.67 s.
2. **`from` in `applyStun(wall, from)` is not defined in the doc.** I chose "the player's
   position at the start of the frame" (see Decisions). The doc should say this and give the
   pushback direction rule, including the case where the player's center is inside the wall.
3. **Rect `Bounds` origin is not defined** (top-left vs center). I chose top-left. Item 4
   (`CollisionSystem`) and later code should use the same convention; the doc should say so.
4. **Retry count wording.** "Retry up to 8 random angles" could mean 8 or 9 attempts in total. I
   implemented 1 + 8 = 9 attempts.
5. **`CollisionSystem` gained `rectRect` and `closestPointOnRect`**, which the UML in 3.3 does not
   list (it lists circleCircle, circleRect, sweptCircleCircle). They are geometry, which 3.2 gives
   to `CollisionSystem`. Suggest adding them to the class diagram.
6. Minor: the 3.3 UML gives no return type for `applyStun`; I return `boolean`.
