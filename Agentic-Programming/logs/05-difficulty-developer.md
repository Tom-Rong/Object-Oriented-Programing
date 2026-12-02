# 05 - Difficulty + dev stress tools - Developer report

## Task
Backlog item 5 (doc v8): `DifficultyManager` plus the dev-only F2 stress tools (P burst, FPS counter).
Doc sections: v8 row, 2.3 "Difficulty step", "Difficulty details (v8)", "Spawner guard (v8)", 2.7,
3.2 (`DifficultyManager`, `DebugTools`), 3.3 UML (`DifficultyManager { +spawnInterval(elapsed) +speedMultiplier(elapsed) }`),
3.5 step 4, 4.3 V9 and V14.

## Plan
- Put the difficulty constants and the 1 ms spawner guard in `src/core/config.ts`.
- Pure, stateless `DifficultyManager` with exactly the 2.3 formulas.
- `Spawner.update` treats intervals below 1 ms (and 0, negative, NaN) as 1 ms.
- GameScene keeps `elapsed` (reset in `create()`), applies difficulty in step 4; speed fixed at spawn.
- Dev-only `DebugTools` (FPS text bottom-left, P burst of 100), created only when `import.meta.env.DEV`.
- Tests, build, and a check that the production bundle has no DebugTools code.

## Files changed
| File | Doc section |
|---|---|
| `src/core/config.ts` | 2.3 Difficulty step/details: new `DIFFICULTY` (stepSeconds 10, tolerance 1e-9, intervalFactor 0.9, minInterval 250, speedFactor 1.1, maxSpeedMultiplier 2.5); 2.3 Spawner guard: new `SPAWNER.minInterval = 1` (ms). `PROJECTILE` comment updated, values unchanged |
| `src/core/DifficultyManager.ts` (new) | 3.2, 3.3 UML, 2.3 v8: `spawnInterval(elapsed)` = max(250, 1000 x 0.9^level) ms, `speedMultiplier(elapsed)` = min(2.5, 1.1^level), level = floor((elapsed + 1e-9) / 10). No state; negative/NaN elapsed is level 0. No Phaser import (2.7) |
| `src/core/Spawner.ts` | 2.3 Spawner guard (v8): `interval >= 1 ? interval : 1` (so 0, negative, NaN all become 1 ms). Previously intervals <= 0 returned false |
| `src/game/DebugTools.ts` (new) | 3.2 DebugTools, V14: FPS text bottom-left (origin 0,1 at (8, 792)) from `game.loop.actualFps`, refreshed every 0.25 s of real frame time; `keydown-P` queues 100 per press, `event.repeat` ignored; `takeBurst()` hands the queue to GameScene. Listener removed explicitly on scene SHUTDOWN (KeyboardPlugin also removes all on shutdown); text is destroyed with the scene |
| `src/game/scenes/GameScene.ts` | 3.5 step 4: `elapsed += dt` (capped dt), interval and speed from `DifficultyManager`, spawn loop at `PROJECTILE.baseSpeed x multiplier`, then the pending P burst through `Spawner.spawn` at the same speed. `elapsed` and `difficulty` reset in `create()` (restart). `debugTools = import.meta.env.DEV ? new DebugTools(this) : null` in `create()`; the FPS timer is updated before the game-over early return so the counter keeps refreshing on the game-over screen |
| `src/vite-env.d.ts` (new) | `/// <reference types="vite/client" />` for `import.meta.env` types |

## Tests added
- `tests/DifficultyManager.test.ts` (new, 47 tests): base values 0-10 s; statelessness; 10.0 s and 20.0 s boundaries (and 19.99 s);
  accumulated 0.05 s frames (frame 199 vs 200, 399 vs 400) and 60 fps frames (599 vs 600); levels 0-19 against the doc formulas;
  floor (level 13 ~254.19 ms, 139.99 s > 250, 140 s = 250); cap (level 9 ~2.358, 99.99 s < 2.5, 100 s = 2.5 = 450 px/s);
  far beyond (150 s ... Number.MAX_VALUE, Infinity); monotonic over 0-300 s; negative/NaN/-Infinity give base values;
  existing projectile keeps 180 px/s after the level rises while a new one gets 198 px/s.
- `tests/Spawner.test.ts`: guard suite (exact 1 ms -> 50 spawns per 0.05 s frame; 0.5, 0.001, 1e-12, 0, -100, NaN, -Infinity
  all behave like 1 ms and the catch-up loop terminates with 50; 200 frames never exceed 50 each, total 10000; leftover from
  a 1000 ms interval then a tiny interval still terminates (1049 spawns, see design issues); 250 ms gives 4/s).
  The old assertion "interval <= 0 returns false" was replaced because v8 changes that rule.
- `tests/config.test.ts`: `DIFFICULTY` and `SPAWNER` values (+2 tests).

## Build/test result
- `npm test`: PASS, 15 files, 293 tests.
- `npm run build`: PASS (tsc 0 errors, vite build ok, 1 JS chunk).
- Production bundle check (`grep -r dist/`): `"FPS: "`, `keydown-P`, the FPS text color `9fe870`, `monospace`: 0 matches.
  The `DebugTools` class is tree-shaken out. Remaining matches: `takeBurst` appears once, in GameScene's call site
  `this.debugTools?.takeBurst() ?? 0`, which is inert because `debugTools` is always null in production. `actualFps` matches
  only Phaser's own TimeStep code.
- V14 (manual fps with 100 projectiles) needs the human/tester in `npm run dev`.

## Design issues
1. "One frame (<= 0.05 s) can owe at most 50 spawns" only holds if the leftover time is under 1 ms. If the interval dropped
   from 1000 ms to below 1 ms in one step, up to ~1 s of leftover would be owed at once (1049 spawns in the test). The loop
   still terminates, and it is unreachable in play (the interval only goes 1000 -> 900 -> ... -> 250). The doc could say
   "at most 50 spawns per 0.05 s of time" instead.
2. The doc does not say what `DifficultyManager` returns for negative or NaN `elapsed`. Implemented as level 0 (base values).
   It also does not say whether NaN intervals hit the Spawner guard. Implemented as 1 ms (bounded).
3. The doc does not say whether P presses during the game-over screen count. In this implementation they are queued but never
   spawned (the update stops), and the queue is dropped on restart (new DebugTools). The FPS counter keeps refreshing after game over.
4. Burst projectiles are aimed like normal spawns (at the player). The doc does not say this, so I took it from "through the
   normal `Spawner.spawn`". They do not affect the Spawner timer.
