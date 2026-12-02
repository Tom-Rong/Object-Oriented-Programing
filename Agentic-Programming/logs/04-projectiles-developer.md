# 04 Projectiles, Spawner, CollisionSystem, game over: Developer report

## Task
Backlog item 4 (doc section 5): `Projectile`, `Spawner`, the rest of `CollisionSystem`, and an interim game over.
Doc v6 sections covered: 2.3 (projectile rows, "Projectile spawn details" with the uniform-perimeter change, "Projectiles vs stun", "Frame time cap"), 2.6 F2/F3/F5, 3.2, 3.3 (Projectile, Spawner, CollisionSystem), 3.5 steps 0 to 7.

Mid-task spec change from the architect (now in doc 2.3 v6): the spawn point is one uniformly random point on the whole border (perimeter 4160 px). This replaces "pick an edge, then a point". Implemented.

## Plan
- Add the projectile and frame constants to `config.ts`.
- Add `Projectile`, `Spawner`, `circleCircle`/`sweptCircleCircle`, and pure helpers for steps 0, 5 and 6.
- Wire GameScene steps 0 to 7, the interim game over and a clean restart. Draw projectiles in Renderer.
- Write Vitest tests for V7, V8, F3, F5, the spawner rules, and lethality while stunned or immune.

## Files changed
| File | Doc section |
|---|---|
| `src/core/config.ts` | 2.3: `PROJECTILE` {radius 6, baseSpeed 180, outsideMargin 20, baseInterval 1000 ms}, `FRAME.maxDt` 0.05 |
| `src/core/Projectile.ts` (new) | 3.2/3.3: extends `Hazard`, implements `IUpdatable` and `ILethal`; `velocity`, `radius`, `update(dt)`, `isOutside(arena)`, circle `getBounds()` |
| `src/core/Spawner.ts` (new) | 3.2/3.3, 2.3 spawn rows: `update(dt, interval)` (interval in ms), `spawn(target, speed, rng)`; arena passed to the constructor |
| `src/core/CollisionSystem.ts` | 3.3, F3: added `circleCircle(a, b)` and `sweptCircleCircle(aStart, aEnd, bStart, bEnd, rSum)`. Existing methods unchanged |
| `src/core/projectileSteps.ts` (new) | 3.5 step 5 `updateProjectiles(projectiles, dt, arena)`; step 6 `resolveProjectileHit(player, playerStart, projectiles, dt, collision)` |
| `src/core/frameTime.ts` (new) | 3.5 step 0 / 2.3 frame time cap: `capFrameDt(deltaMs)` |
| `src/game/scenes/GameScene.ts` | 3.5 steps 0 to 7, interim game over and restart |
| `src/game/Renderer.ts` | 3.2: draws projectiles as small red circles on top of walls and the player; a dead player is grey |

## Design decisions
- **Spawner interval is in milliseconds**, and `dt` is in seconds. Elapsed time is accumulated and the leftover is kept after each spawn. The first spawn is at 1.0 s. A 1e-9 s tolerance makes 20 × 0.05 s reach exactly 1.0 s. `update` reports one spawn per call. When a long frame owes more than one spawn, `update(0, interval)` reports the next one, and GameScene loops on that so no spawn is lost. With the 50 ms cap and the 250 ms floor this never happens in practice.
- **Spawn point**: one `rng()` call × perimeter, walked clockwise from the top-left corner: top left to right, right side top to bottom, bottom right to left, left side bottom to top. `rng` is clamped to [0, 1]. Zero-length aim falls back to the arena center. If that is also zero (only possible in a degenerate arena), it aims at (0, 1).
- **`isOutside`**: true when the whole circle is strictly past the margin line, e.g. `x + r < -20`. A circle exactly touching the line is kept.
- **Step 6 helper `resolveProjectileHit`** (new pure core function, like `resolveWallStun`):
  - It gets the player's start position, captured by GameScene before step 1.
  - It rebuilds each projectile's start as `position - velocity * dt`. This is exact because projectiles move linearly. So `Projectile` needs no previous-position field.
  - On a hit it sets `player.alive = false` and returns the projectile.
  - It does not check stun or immunity, so projectiles are lethal at all times (2.3 v6).
- **Step 5 helper `updateProjectiles`**: updates each projectile and returns a new array without the ones outside.
- **`capFrameDt(deltaMs)`**: `min(delta/1000, 0.05)`. NaN or a negative delta gives 0.
- **Game over / restart**:
  - On a hit, `gameOver = true` and `update()` returns early from then on.
  - The text "Game over: click to restart" is shown. A left-button `POINTER_DOWN` calls `this.scene.restart()`.
  - `create()` resets every field: player, walls, projectiles, both spawners, and the `gameOver` flag.
  - Phaser's `InputPlugin.shutdown` calls `removeAllListeners()`, so neither the InputHandler listener nor the restart listener is duplicated. I checked this in `node_modules/phaser/src/input/InputPlugin.js`.
  - Movement input is ignored after game over.
- `Math.random` is used as `rng` only in GameScene.

## Tests added
- `tests/Projectile.test.ts` (11): type, lethal, radius, bounds; straight-line motion; velocity copied; dt ≤ 0. **V7**: `isOutside` at the exact limit vs 0.01 px past it on all 4 edges and all 4 corners, plus projectiles flying off in 6 directions.
- `tests/Spawner.test.ts` (22):
  - Timing: first spawn at 1.0 s at 20 fps and 60 fps; spawns at 1, 2, ..., 10 s; no drift over 100 s; catch-up after a 3.5 s frame; leftover carried over uneven frames; custom/invalid intervals.
  - Spawn: one rng call per spawn; each side reachable; corners mapped correctly; every point on the border; 40k seeded spawns give top+bottom ≈ 61.5% and each side within 1% of its length share; uniform along a side.
  - Aim: at the target with 180 px/s; fixed at spawn time; passes through the target; custom speed; zero-length fallback to the center (mid-edge and corner); radius 6; custom arena.
- `tests/CollisionSystem.test.ts` (+10):
  - `circleCircle`: overlap, containment, touching at exactly 20 px, a 20.01 px miss, symmetry, zero radii.
  - `sweptCircleCircle`: static case, tunneling pass-through, exactly 20 vs 20.01 px, t clamped to [0, 1], crossing paths at different times is a miss, parallel motion, symmetry.
- `tests/projectileSteps.test.ts` (21):
  - Step 5 removal and keep cases; the input array is not mutated.
  - **V8/F3**: head-on at 450, 2000 and 10000 px/s in one 50 ms frame; at a 30° angle at the same speeds.
  - The player moving into a path where only the swept check of both bodies hits. The player moving away, with the exact boundary computed from the cross product. A near miss at 20.01 px vs a hit at 20 px.
  - A projectile spawned this frame. Lethal while **stunned** and while **immune**. A dead player is not hit again. 500 fuzz shots at the 2.5× speed cap are all detected.
  - **F5**: 10-minute simulations (fixed 50 ms frames, and a moving player with jittery and capped frames). At most 10 projectiles alive at once; 600 spawned.
- `tests/frameTime.test.ts` (3): the dt cap.
- `tests/config.test.ts` (+2): the doc's projectile and frame values.

## Build/test result
- `npm run build`: **pass** (tsc with no errors, vite build OK).
- `npm test`: **pass**, 14 files and 205 tests.
- `grep phaser src/core`: no matches (V3).

## Design issues / doc gaps
1. **Step 5 removes before step 6 checks.** A projectile that crosses the player and gets fully past the arena + 20 px margin in the same frame is removed before the swept check, so it would be missed. This needs a speed above about 800 px/s at the 50 ms cap, which is more than the 450 px/s cap, so it cannot happen with the doc's values. If speeds ever go higher, run step 6 on the list from before the removal. This is why the V8 tests use speeds that keep the projectile inside the margin.
2. **Not in the doc yet**: the new core functions `updateProjectiles` and `resolveProjectileHit` (`core/projectileSteps.ts`) and `capFrameDt` (`core/frameTime.ts`). They should be added to the 3.2 table and named in 3.5 steps 0, 5 and 6.
3. **Not in the doc yet**: the Spawner interval unit (ms), the leftover/catch-up behavior, and the clockwise perimeter mapping (top-left corner = 0).
4. The 2.3 "Projectile spawn" row still says "Random point on a random arena edge". It should be reworded to match the v6 "spawn details" row.
5. There is no `Player.die()` method. The step 6 helper sets the public `alive` field directly. Consider adding a method in item 7.
6. F2 (50 fps with 100 projectiles) is not unit-testable. The per-frame work is O(n) with no allocation beyond small vectors. Needs a manual check by the Tester or human.
