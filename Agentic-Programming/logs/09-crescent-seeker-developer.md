# 09 - Crescent and Seeker star - Developer report

## Task
Backlog item 9 (doc v15): the Crescent and the Seeker star, with unit tests and drawings in both skins.
Doc sections: 2.8 (types, Picking a type, Pace, Path rule, Turn details, Hit shapes), 2.9 (Crescent and Seeker star row),
3.1 (`IRetargeting`), 3.2, 3.3, 3.5, F1-F9, V15-V20.
Splitter and Shard (item 10) are not built. DEVELOPMENT_DOC.md was not edited. Nothing was committed.

## Plan
- Core: config values, a `kind` tag on every projectile, and `lastMove` (the straight move of the last frame) used by the hit check.
- `Crescent` turns inside its own `update`, at the end of the frame, before removal.
  `SeekerStar` implements `IRetargeting`; a new step `retargetProjectiles` gives it the player position after moving.
- `LAUNCHABLE_TYPES` gets both types, so all five are equally likely (1/5 each).
- Drawings in Classic and Binary. The type-to-drawing maps are now `Record<ProjectileKind, ...>`, so a type with no drawing does not compile.
- Tests, a pace simulation with all five types, build.

## Files changed
| File | Doc section |
|---|---|
| `src/core/config.ts` | 2.8: `CRESCENT` (radius 14, 1.1x, return shift 200 px), `SEEKER` (radius 9, 1.0x, no turn under 120 px) |
| `src/core/interfaces.ts` | 3.1: added the planned `IRetargeting` (nothing existing changed). `ISplitting` is left for item 10 |
| `src/core/Projectile.ts` | 2.8, F3: `ProjectileKind` type and `kind` field; `lastMove`; `speed`; protected `turnToward(point)` (keeps the speed) |
| `src/core/projectiles/Lance.ts`, `Wave.ts` | `kind` only |
| `src/core/projectiles/Crescent.ts` (new) | 2.8 Crescent path and Turn details |
| `src/core/projectiles/SeekerStar.ts` (new) | 2.8 Seeker star path and Turn details, 3.1 `IRetargeting` |
| `src/core/ProjectileFactory.ts` | 2.8 Picking a type: five types. `build` and `create` also take the aim point (optional in `create`) |
| `src/core/Spawner.ts` | 2.8: passes the aim point (the target, or the arena center when the target gives no direction) |
| `src/core/projectileSteps.ts` | 3.5 steps 5-6: new `retargetProjectiles(projectiles, playerPos)`; `resolveProjectileHit` uses `p.lastMove` instead of `velocity * dt` |
| `src/game/scenes/GameScene.ts` | 3.5 step 5: calls `retargetProjectiles` right after `moveProjectiles` |
| `src/game/skins/classicProjectiles.ts` | 2.9: Classic Crescent and Seeker star; map is now a `Record` over every kind |
| `src/game/skins/binaryProjectiles.ts` | 2.9: Binary Crescent and Seeker star (plus a dimmer picture after the decision); map is now a `Record` |

## How the rules were built
- **Crescent.** Every frame it moves in a straight line. Then, if its center has been inside the arena and is now outside,
  it turns once toward its return point and keeps its speed. "Has been inside" is checked along the whole move of each
  frame, so a short clip across a corner also counts. The turn happens in `update` (step 5), so it always comes before
  removal (end of step 6). At the turn the center is at most one frame's move (about 25 px) outside, and removal needs
  14 + 20 = 34 px, so it is never removed before turning.
- **Return point.** The starting side is the side the start position is outside of. Along that side it moves 200 px
  toward the end with more room, clamped to the side. A tie (exact middle) goes toward the larger coordinate.
  The point is fixed at spawn and does not depend on the player.
- **Seeker star.** It adds up the distance it has flown. Once that reaches half of start-to-aim-point, the next
  `retarget(playerPos)` makes the one decision. If the player is closer than 120 px it never turns; otherwise it turns
  toward the player and keeps its speed. Exactly 120 px turns.
- **Straight frames and hits.** A turn changes the velocity after the frame's move. The hit check now uses `lastMove`
  (the real move of the frame) rather than the new `velocity * dt`. A test proves this matters: on the Crescent's turn
  frame, the player sits on that frame's path. Using `lastMove` gives a hit; rebuilding the move from the new velocity would miss.
- **Exhaustive drawings.** `ProjectileKind = 'bolt' | 'lance' | 'wave' | 'crescent' | 'seeker'`. Both skins use
  `Record<ProjectileKind, ...>`, so if item 10 adds `'splitter' | 'shard'` without drawings, the build fails.
  Before this, the maps were keyed by constructor, and a missing entry silently drew nothing.

## How they look (2.9)
| | Classic | Binary |
|---|---|---|
| Crescent | Magenta crescent (`0xd500f9`), round side forward, horns back; faint ring = hit circle | Violet crescent outline with 5 alternating `0`/`1` digits along the arc; faint ring = hit circle |
| Seeker star | Lime four-point star (`0xc6ff00`), one point forward; faint ring = hit circle. After the decision: fill and outline at 45% | Gold four-point star outline (`#ffe14d`) with a `1` inside. After the decision: a second, dimmer picture |

- Both rotate with their direction. Both colors are new: no other projectile, player state, ring or background uses them.
- Both are drawn inside their hit circle and never reach past it (the 2.8 limit is 2 px). The shape inside is smaller
  than the hit circle, so a faint ring shows the full hit area.
- Binary pictures are painted once per page load. Nothing new is created per frame.

## Tests added
- `tests/TurningProjectiles.test.ts` (new, 30 tests):
  - config values
  - Crescent: shape and speed; return point on every side, at corners, at the middle and from inside
  - Crescent turn: once, at the end of the frame, outside, never removed before; straight moves each frame; speed kept
  - Crescent: corner clip; never entered (no turn); dt <= 0
  - Crescent hits: on the turn frame; on the return path; while stunned or immune
  - Crescent: 201 border points x 6 targets at 450 px/s
  - Seeker star: shape and speed; aim point from the Spawner (also a NaN target); nothing before halfway; turn at halfway
  - Seeker star: 119.99 / 120 / 500 px; decides only once; long frame past halfway
  - Seeker star: kills a player who stepped 250 px aside; 301 border points with a moving player (it always decides
    inside the arena, keeps its speed and leaves)
  - `retargetProjectiles` touches only projectiles that can retarget
- Updated for five types:
  - `ProjectileFactory.test.ts`: fifths, equal chances, five kinds, speeds, aim point passed on
  - `Spawner.test.ts`: the Lance roll is now 0.3
  - `ProjectileTypes.test.ts`: the straight-path test covers only Bolt, Lance and Wave; start-position tests cover all
    five; the 10-minute mixed run calls `retargetProjectiles` and expects 5 types at about 1/5 each
  - `paceSimulation.ts`: calls `retargetProjectiles` with the still player's position (the place picked at the latest spawn)

## Pace (2.8, V19)
The pace tests in `ProjectileTypes.test.ts` pass with all five types (10 places, 10 seeds, 0-60 s and at the cap).
A longer run (40 seeds x 60 s per row, temporary file, deleted afterward):

| Start | Player | Longest empty gap (limit 2.0 s) | Slowest entry (limit 1.0 s) | Removed before entering |
|---|---|---|---|---|
| 0 s | center / top edge / left edge / random | 0.000 s | 0.150 s | 0 |
| 0 s | corner (14, 14) / far corner | 0.617 s | 0.117 s | 0 |
| 140 s (cap) | all six | 0.100 s | 0.067 s | 0 |

No type is slower than 1.0x. The P burst was not changed. It was not needed: a 100-projectile mixed burst still all
leaves (existing test), and the 10-minute run stays under 60 projectiles alive.

## Build/test result
- `npm run build`: pass (tsc with no errors, vite build OK).
- `npm test`: pass, 24 files, 596 tests (was 540).
- `grep phaser src/core`: no matches.
- Not checked in a browser (no human play test from me). Looks and frame rate need the V18 check by the architect.

## Design issues
1. **Aim point for the Seeker star.** 2.8 says it turns "halfway to the aim point", but the 3.3 UML
   `create(type, position, direction, speed)` passes no aim point. I added an optional 5th parameter, `aimPoint`, to
   `ProjectileFactory.create` and a 3rd to `ProjectileType.build`. Without an aim point, `create` uses a point 1000 px ahead.
   The doc's UML could add it.
2. **Hit check uses `lastMove`.** 3.2 describes `resolveProjectileHit` as a swept check. It used to rebuild the
   projectile's move as `velocity * dt`, which is wrong once a projectile turns at the end of a frame. `Projectile`
   now has a public `lastMove` field, and the check uses it. The doc could mention this.
3. **New frame step.** 3.5 lists no place for the Seeker star's `retarget`. I added `retargetProjectiles` right after
   `moveProjectiles` in step 5, with the player's position after this frame's movement. 3.2 and 3.5 could list it.
4. **Crescent return point, small cases the doc does not cover.** (a) Exact middle of a side: it goes toward the larger
   coordinate. (b) The "starting side" is the side the start position is outside of. (c) A Crescent made at a point
   inside the arena (tests only) uses the nearest side. (d) A Crescent whose center never gets inside (only possible
   with a target outside the arena) never turns, and it is removed normally.
5. **Drawn shape vs hit circle.** A crescent and a four-point star fill less than their hit circle. They never reach
   past it (the 2.8 limit), but some of the hit circle is empty space. A faint ring shows the full hit circle so the
   danger area can be seen. The architect should confirm this reads well (V18).
6. `ProjectileKind` and `kind` are new public names in core (not in the UML). They exist so the skins' maps can be
   checked as complete at compile time.

## v16 follow-up: larger, thicker Crescent
Architect, after playing: "the crescent needs to be a bit larger than the normal circle". Doc v16: 2.8 Crescent row,
2.9 Crescent row.

| File | Change |
|---|---|
| `src/core/config.ts` | `CRESCENT.radius` 14 → 18 (larger than the player's 14). Reach, start offset and removal follow from it |
| `src/game/skins/classicProjectiles.ts` | Thick crescent: the bite is a circle of 0.6 × radius, 0.6 × radius behind the center. The front is as thick as the whole radius, and the crescent fills about 2/3 of the hit circle (before: a sliver with an 8 px thick front). Faint hit ring kept |
| `src/game/skins/binaryProjectiles.ts` | Same thick crescent outline; 7 alternating digits (6.5 px tall, was 5 digits of 5 px) along an arc through the band. Faint hit ring kept |
| `tests/TurningProjectiles.test.ts` | Radius 18 in the config, shape and return-path tests; hand-made starts moved from 14 to 18 px outside. New test: worst-case turn |

- **Size limit.** The crescent is cut from the hit circle itself, so it never reaches past it. Only the 1 px edge line
  goes over, by 0.5 px (Classic); Binary draws its outline inside. The 2.8 limit is 2 px.
- **Never removed before turning.** At the speed cap (450 × 1.1 px/s) and the 50 ms frame cap, it turns at most
  24.75 px outside. Removal needs 18 + 20 = 38 px. The new test covers this worst case, and the 201-border-point sweep
  at 450 px/s still passes.
- **Pace (same 40-seed run as above).** Results did not change: longest empty gap 0.617 s (limit 2.0 s), slowest entry
  0.150 s (limit 1.0 s), 0 removed before entering. The start-position tests use the new reach of 18 and pass.
- **Results.** `npm test`: 24 files, 597 tests pass. `npm run build`: pass. Not checked in a browser; the look needs the architect's V18 check.
- **Design issues:** none.
