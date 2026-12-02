# 05 - Difficulty + dev stress tools - Evaluator report

Doc: DEVELOPMENT_DOC.md v8 (includes the architect's later edits to the Spawner guard row, the negative/NaN elapsed rule and the DebugTools row).
Diff base: HEAD 3cd7d22 (uncommitted working tree). Developer log: logs/05-difficulty-developer.md.

## Verdict: **PASS**

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only item 5: `DifficultyManager`, Spawner guard, config constants, GameScene step 4, `DebugTools`, `vite-env.d.ts` (type reference needed for `import.meta.env`). The other edits are comment-only (`PROJECTILE` comment in config.ts, Spawner doc comment) |
| SRP | PASS | `DifficultyManager` (src/core/DifficultyManager.ts:10-28) only maps elapsed to interval and multiplier. It is pure and stateless, and `elapsed` is kept by GameScene (doc 3.2). `DebugTools` (src/game/DebugTools.ts) only handles the FPS text and the P-burst request; spawning stays in GameScene through `Spawner.spawn` |
| ISP | PASS | Neither new class implements an interface, and doc 3.3 shows none for them. `src/core/interfaces.ts` is unchanged |
| Signatures (3.3 UML) | PASS | `DifficultyManager { spawnInterval(elapsed) speedMultiplier(elapsed) }` matches. The `level` helper is private. `Spawner.update(dt, interval)` and `spawn(target, speed, rng)` signatures are unchanged. `DebugTools` is a game-layer class listed in 3.2 only (like InputHandler/Renderer) |
| Rules 2.3 Difficulty step / details | PASS | src/core/DifficultyManager.ts:14 `max(250, 1000*0.9^level)`, :20 `min(2.5, 1.1^level)`, :26 `floor((elapsed + 1e-9)/10)`, :25 negative/NaN gives level 0. Constants are in src/core/config.ts:49-56. Speed is fixed at spawn: GameScene.ts:94 computes `speed` once and passes it to `spawn`, and Projectile velocity is never rescaled. The new interval applies on the next check and the Spawner keeps leftover time |
| Rules 2.3 Spawner guard | PASS | src/core/Spawner.ts:33 `interval >= 1 ? interval : 1`. NaN, 0 and negative values fail the `>=` test, so they become 1 ms. The step is at least 1 ms, so the catch-up loop gives at most one spawn per 1 ms of accumulated time (the 1049 test matches the doc's "plus any leftover") |
| 3.5 step 4 | PASS | GameScene.ts:92-104 follows the doc order: `elapsed += dt` (capped dt), interval and multiplier, the `spawner.update` loop at `baseSpeed x multiplier`, then the pending P burst |
| `elapsed` reset on restart | PASS | GameScene.ts:52-53 in `create()`, which `scene.restart()` re-runs |
| 3.2 DebugTools: dev-only | PASS | GameScene.ts:70 `import.meta.env.DEV ? new DebugTools(this) : null`. I ran `npm run build` myself and grepped dist/assets/*.js: `FPS: `, `keydown-P`, `9fe870`, `DebugTools`, `BURST` each have 0 matches. The only matches are the inert call sites `this.debugTools=null` and `debugTools?.takeBurst()`/`update` (always null). The 3 `actualFps` matches are Phaser's TimeStep |
| 3.2 DebugTools: FPS text | PASS | Bottom-left (DebugTools.ts:27, origin (0,1) at (8, 792)), from `game.loop.actualFps`, refreshed every 0.25 s (:45-50) |
| 3.2 DebugTools: P burst | PASS | 100 per press, `event.repeat` ignored (:59-62). Aimed at `player.position` through the normal `Spawner.spawn` at the current `speed` (GameScene.ts:101-104). `spawn` does not touch `Spawner.elapsed` (Spawner.ts:50-58), so the timer is unchanged |
| P during game over is "discarded" | PASS (with note) | Presses during game over raise `pending` (DebugTools.ts:61), but GameScene.update returns at :75 before `takeBurst`, so no projectile is ever spawned. The game-over state lasts until `scene.restart()` (GameScene.ts:137), which builds a new DebugTools with `pending = 0`. The old instance's listener is removed at SHUTDOWN (DebugTools.ts:37-39, and KeyboardPlugin.shutdown also calls `removeAllListeners`). So the observable effect equals "discarded". The mechanism queues and then drops rather than rejecting at press time. This is not a doc violation, because the doc specifies the effect and not the mechanism |
| No duplicate listeners/text on restart | PASS | The text is on the scene display list and is destroyed on shutdown. The listener is removed explicitly with `once(SHUTDOWN)` and by Phaser's KeyboardPlugin shutdown. `create()` makes exactly one new instance |
| V9 | PASS | tests/DifficultyManager.test.ts covers base values for 0-10 s, the boundaries at 10/20 s, accumulated float frames (0.05 s and 1/60 s), levels 0-19 against the formulas, the floor (level 13 vs 14), the cap (level 9 vs 10, 450 px/s), large and infinite inputs, monotonicity, negative/NaN/-Infinity inputs, and speed fixed at spawn. tests/Spawner.test.ts covers the guard (0.5, 0.001, 1e-12, 0, -100, NaN, -Infinity mean 50 per frame; 200 frames give 10000 total; the leftover case; 250 ms gives 4/s) |
| V14 | PASS (tools exist, dev-only) | The fps measurement is left to the human tester |
| F1 | PASS | The catch-up loop is bounded by the 1 ms guard. DifficultyManager returns finite values for every input, including Infinity, NaN and MAX_VALUE (tested). No new throw paths |
| F3 | PASS | The max speed is 180 x 2.5 = 450 px/s (tested), which is 22.5 px/frame at the 50 ms cap and below the ~690 px/s edge-removal limit in 2.6. Bursts use the same capped `speed` |
| F5 | PASS | Burst and normal projectiles go through the same `updateProjectiles` removal. No new long-lived collections: `pending` is reset by `takeBurst` every live frame |
| Architecture 2.7 / F7 | PASS | `grep -r "phaser" src/core` finds no matches. DifficultyManager takes `elapsed` explicitly and never reads the clock |
| Tests run | PASS | `npm test`: 15 files, 293 tests passed. `npm run build`: OK |

## FAIL items
None.

## Observations (not failures)
1. Neither the P-burst behavior (aims at the player, does not move the Spawner timer, discarded after game over) nor the `elapsed` reset on restart has a unit test. Both live in the Phaser layer (GameScene/DebugTools), so the doc does not require unit tests for them (V14 is a human check). I verified both by reading the code. No test asserts that `Spawner.spawn` leaves the timer unchanged, although such a test would be cheap.
2. `DebugTools.update(delta/1000)` runs before the game-over return, so the FPS text keeps refreshing on the game-over screen. The doc allows this and does not forbid it.

## Doc gaps
1. "Presses during the game-over screen are discarded" does not say whether that means rejected at press time or never acted on. The implementation does the second. Its effect is the same, but the architect may want to state that only the effect matters.
2. 3.3 UML has no `DebugTools` box, and 3.2 does not list its public methods (`update(realDt)`, `takeBurst()`). This matches how InputHandler and Renderer are documented, but the doc could say that game-layer classes are not in the UML.
3. The doc does not say whether `DebugTools` uses the capped or the real frame time for its 0.25 s FPS refresh. The implementation uses the real `delta`, which seems right for an FPS display.
