# 08 - Projectile types: Bolt, Lance, Wave - Developer report

## Task
Backlog item 8 (doc v12): capsule hits, `ProjectileFactory`, Bolt, Lance and Wave.
Doc sections: 2.3, 2.6 (F2, F3, F5, F8), 2.7, 2.8, 3.1-3.3, 3.5 steps 4-7, V15-V17.
Crescent, Seeker star, Splitter and Shard are not built, and nothing was added for them.

## Plan
- Add the `capsule` shape and an exact check for a moving player against a moving capsule.
- Add `Lance`, `Wave` and `ProjectileFactory`. Inject the factory into `Spawner`.
- Make the hit check and the removal check use the projectile's own shape.
- Draw each type with its own shape and color.
- Add tests, then run tests, build and a real browser.

## Files changed
| File | Doc section |
|---|---|
| `src/core/interfaces.ts` | 3.1: new `capsule` bounds, copied from the doc |
| `src/core/config.ts` | 2.8: sizes and speeds of `BOLT`, `LANCE`, `WAVE` |
| `src/core/CollisionSystem.ts` | 2.6 F3, 2.8: `sweptCircleCapsule`, and `sweptCircleShape`, which picks the check from the shape. Its type allows only circles and capsules, so rects and rings do not compile |
| `src/core/Projectile.ts` | 2.8: `reach` (center to farthest point), used by `isOutside` |
| `src/core/projectiles/Lance.ts`, `Wave.ts` (new) | 2.8, 3.2: only their own shape |
| `src/core/projectiles/capsule.ts` (new) | Geometry helpers shared by Lance and Wave |
| `src/core/ProjectileFactory.ts` (new) | 2.8 Picking a type, 3.2 |
| `src/core/Spawner.ts` | 2.8, 3.2: picks the type, then the border point. The unused `radius` parameter is replaced by the factory |
| `src/core/projectileSteps.ts` | 3.5 step 6: uses the projectile's shape; the Bolt still goes through `sweptCircleCircle` |
| `src/game/projectileShapes.ts` (new) | 2.8: one drawing per type |
| `src/game/Renderer.ts`, `src/game/scenes/GameScene.ts` | 3.2: use the new drawings; inject the factory |

## Tests added
- `tests/sweptCapsule.test.ts` (12): exact touch, round ends, crossing in one frame, parallel motion, and 4 x 5000 random
  motions compared with a brute-force check of 401 moments per motion.
- `tests/ProjectileFactory.test.ts` (11): fixed rng, equal chances, speeds, rng of 1, out of range and NaN.
- `tests/ProjectileTypes.test.ts` (23): shapes, removal, hits (also while stunned or immune), paths from the whole border and all four
  corners, 10 minutes of mixed projectiles on the difficulty ramp, and a burst of 100.
- `tests/Spawner.test.ts`: updated for two rng values per spawn, plus rng out of range and the injected factory.
- `tests/config.test.ts`: the new values.
- `tests/projectileSteps.test.ts`: the old 10-minute runs now use Bolts only, so their old limit of 10 alive still applies.
- `tests/DifficultyManager.test.ts`: one extra rng value per spawn.

Two deliberate bugs were tried and then undone: without the "segments cross" rule 6 tests fail; with removal by thickness
instead of `reach` 5 tests fail.

## Build/test result
- `npm test`: PASS, 22 files, 474 tests.
- `npm run build`: PASS, 0 TypeScript errors.
- No Phaser import in `src/core`.
- Headless Edge (WebGL, dev build, temporary script outside the repo):

| Check | Result |
|---|---|
| P burst: 103 projectiles on screen, 99 left at the end of the fps count (37 Bolts, 37 Waves, 25 Lances) | 60 fps, worst frame 20 ms |
| Objects in the scene after the burst | 7, same as before |
| 18 s after the burst (normal spawning on) | 17 projectiles: burst gone, count bounded |
| Screenshots of all three types, 3 directions each | Clearly different; each points the right way |
| Real hit by the end of a Wave | Game pauses, game over screen opens |
| Console | One 404 for `favicon.ico` (the repo has none). No game errors |

For the fps run the script turned off game over and slowed new projectiles.
One earlier script run logged "Cannot pause non-running Scene" because the script itself paused and restarted the scene.
Without that, the warning was gone. The Restart button was not pressed in this check.

## Design issues
Simplest reading used for each. All are questions for the architect.
1. **Long projectiles start partly inside the map.** The doc puts the center exactly on the edge, so half of a Lance (50 px) or
   Wave (80 px) is in the map at once. A player closer to the edge than that can be hit the moment it spawns.
2. **Removal is a little late.** "Farthest point from its center" is measured in every direction, so a Lance or Wave can be
   removed later than its exact shape would need. It is never early.
3. **`reach` is not in the UML.** It was needed for the removal rule. So is `create(type, ...)` next to `pick(rng)`:
   the type must be picked before the border point, but built after it.
4. **rng of NaN or out of range** counts as the nearest valid value (NaN as 0). The doc does not say.
5. **Doc 3.1 and 3.2 still say "planned"** for the parts built now.

## Manual check list
1. Start a run: within the first few seconds there are red dots (Bolt), long orange spears (Lance) and wide green bars (Wave).
2. The bright tip of a Lance and the arrow marks on a Wave point the way they fly.
3. Lance is the fastest, Wave the slowest.
4. Each type crosses the whole map and leaves. None stops or vanishes inside.
5. Touching any part ends the run: the sides and both ends of a Lance and of a Wave. Flying close by does not.
6. A Wave can be dodged by walking around it and by blinking through it.
7. Standing in the ring stunned, each type still kills.
8. Stand at the edge of the map: is a Lance or Wave appearing half inside the map fair (design issue 1)?
9. Press P: 100 mixed projectiles, fps stays near 60.
10. Restart works as before.

## Follow-up (doc v13: start outside, faster Wave, pace)
Doc sections: 2.8 types table, Start position, Pace; F9; V19. This replaces "centers start on the edge" above:
design issue 1 and manual check 8 no longer apply, and check 3 becomes "Lance is the fastest, Bolt the slowest".

**Changes**
| File | What changed |
|---|---|
| `src/core/Spawner.ts` | The start point is moved straight outward by the type's reach, and the aim starts there. A corner uses the side it was picked on |
| `src/core/ProjectileFactory.ts` | Each type lists its `reach`, because the start point is needed before the projectile is built. A test checks that it matches the projectile |
| `src/core/config.ts` | Wave 0.7x to 1.2x |
| `tests/arenaOverlap.ts`, `tests/paceSimulation.ts` (new) | Test helpers: exact overlap with the arena, and the pace simulation |
| `tests/*.test.ts` | Start position for every type, side and corner; no overlap at spawn; not removed before entering; speeds of at least 1.0x; pace; old "starts on the edge" tests updated |

**Result:** `npm test` PASS (22 files, 512 tests). `npm run build` PASS. Removing the sideways shift on purpose made tests fail; it was undone.

**Removal is safe.** A projectile starts 20 px short of the removal line, so float error cannot remove it. In the simulation, none was removed before entering.

**Measured pace** (200 runs of 60 s per row; still player unless noted)
| Player | Difficulty | Longest empty time (limit 2.0 s) | Slowest entry (limit 1.0 s) | Late entries |
|---|---|---|---|---|
| Center | 0-60 s | 0.00 s | 0.33 s | 0 of 15800 |
| Center | cap | 0.00 s | 0.13 s | 0 of 48000 |
| Left edge, middle | 0-60 s | 0.03 s | **1.18 s** | 33 of 15800 |
| Left edge, middle | cap | 0.00 s | 0.48 s | 0 of 48000 |
| Top edge, middle | 0-60 s | 0.00 s | **1.98 s** | 501 of 15800 |
| Top edge, middle | cap | 0.00 s | 0.80 s | 0 of 48000 |
| Corner (0, 0) | 0-60 s | **2.37 s** (once in 200 runs) | **4.10 s** | 1434 of 15800 |
| Corner (0, 0) | cap | 0.58 s | **1.65 s** | 1814 of 48000 |
| (50, 50) | 0-60 s | 1.03 s | **1.90 s** | 434 of 15800 |
| (50, 50) | cap | 0.07 s | 0.77 s | 0 of 48000 |
| Random place at each spawn | 0-60 s | 0.00 s | **2.33 s** | 67 of 15800 |
| Random place at each spawn | cap | 0.00 s | **1.32 s** | 9 of 48000 |

Bold = over the limit.

**Design issue: two limits are broken when the player is close to an edge.** Checked at base speed for every type:
- Bolt enters at once and Wave within 0.34 s, wherever the player is.
- Only the Lance is late. It starts 50 px outside. If it is picked on the same side the player hugs, its path is almost parallel
  to that side, so it flies along outside the map before it enters. The slowest entry is 4.10 s in a corner, 1.16 s with the player
  100 px from two edges, and 0.79 s at 150 px.
- The 2.37 s gap needs a player who stays exactly in a corner. At (14, 14) the longest gap was 1.43 s.

No game rule was changed. The pace tests assert only the cases that hold.

## Follow-up 2 (doc v13 update: start offset depends on the flight direction)
Doc sections: 2.8 Start position and Pace, F9, V19. This fixes the late Lance entries. The pace numbers above are out of date.

**Changes**
| File | What changed |
|---|---|
| `src/core/Spawner.ts` | Finds the start offset and the aim together, in 30 steps |
| `src/core/ProjectileFactory.ts` | Each type supplies `extentAlong`: how far its shape reaches in a given direction |
| `src/core/projectiles/Lance.ts`, `Wave.ts`, `capsule.ts` | Each shape computes its own `extentAlong` |
| `src/core/config.ts` | `SPAWNER.offsetSteps` = 30 |
| `tests/Spawner.test.ts`, `tests/ProjectileTypes.test.ts` | New start rule; pace at the center, edges, corners, (50, 50) and random places |

**Why it always finds an answer.** The search range goes from 0 to the shape's full reach and is halved at each step. The full reach
is always outside, and the search only accepts offsets that are outside. So even a bad target (outside the arena, NaN) gives a safe start.
For 15000 random player places the gap to the side was between 0 and 0.01 px. Half of those places were very near the border point.

**Result:** `npm test` PASS (22 files, 523 tests). `npm run build` PASS.

**Measured pace** (200 runs of 60 s per row; still player unless noted). No limit is broken. None was removed before entering.
| Player | Difficulty | Longest empty time (limit 2.0 s) | Slowest entry (limit 1.0 s) | Late entries |
|---|---|---|---|---|
| Center | 0-60 s | 0.00 s | 0.15 s | 0 of 15800 |
| Center | cap | 0.00 s | 0.07 s | 0 of 48000 |
| Left edge (14, 400) | 0-60 s | 0.00 s | 0.10 s | 0 of 15800 |
| Left edge (14, 400) | cap | 0.00 s | 0.05 s | 0 of 48000 |
| Top edge (640, 14) | 0-60 s | 0.00 s | 0.15 s | 0 of 15800 |
| Top edge (640, 14) | cap | 0.00 s | 0.07 s | 0 of 48000 |
| Corner (14, 14) | 0-60 s | 0.73 s | 0.15 s | 0 of 15800 |
| Corner (14, 14) | cap | 0.13 s | 0.07 s | 0 of 48000 |
| (50, 50) | 0-60 s | 0.12 s | 0.15 s | 0 of 15800 |
| (50, 50) | cap | 0.00 s | 0.07 s | 0 of 48000 |
| Random place at each spawn | 0-60 s | 0.00 s | 0.15 s | 0 of 15800 |
| Random place at each spawn | cap | 0.00 s | 0.07 s | 0 of 48000 |

Also checked every 2 px of the border against 36 player places at base speed. Slowest entry: Bolt and Lance in the first step
(1/240 s), Wave 0.16 s (near a corner, where its end first slides past outside the arena).

**Browser (headless Edge):** a screenshot with the player at (14, 14) and 100 projectiles; a Wave hit opened the game over screen; a real
click on the Restart button started a clean run (time from 0, no projectiles, player at the center). Console: only the missing `favicon.ico`.

**Design issues:** none. `extentAlong` and `offsetSteps` are not in the doc's class list.

## Follow-up 3 (evaluator: Wave arrow marks flicker)
Only `src/game/projectileShapes.ts` changed:
- The number of arrow marks is now rounded to the nearest whole number instead of rounded down.
- The comment now says a drawing may extend at most 2 px past its hit shape (the Wave reaches 1.31 px).

**Check:** a temporary script drew moving Waves at 720 angles, 600 frames each (432000 drawings). Every one had 7 marks.
The old code would have drawn only 6 marks in 184874 of those frames, which was the flicker.

**Result:** `npm test` PASS (22 files, 523 tests). `npm run build` PASS.
