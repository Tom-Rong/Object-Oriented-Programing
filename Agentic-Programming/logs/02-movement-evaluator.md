# 02 - Movement - Evaluator report

**Overall verdict: PASS** (no blocking issues; non-blocking notes and doc gaps below)

Evaluated against DEVELOPMENT_DOC.md v2. Scope: backlog item 5.2 (`Entity`, interfaces,
`MovementController`, `Player` + right-click movement).
Files inspected: src/core/{interfaces,Entity,MovementController,Player,config}.ts,
src/game/{InputHandler,Renderer}.ts, src/game/scenes/GameScene.ts, src/main.ts,
tests/{Entity,MovementController,Player,config}.test.ts, vite.config.ts, tsconfig.json.
Build and tests were not run here; that belongs to the Tester.

## Checks

| # | Check | Result | Notes |
|---|---|---|---|
| 1 | Scope | PASS | Only item 2 classes and adapters were added. No dash, stun, wall, projectile, or score code. `../lab5/main.exe` is staged but sits outside this project (see N1) |
| 2 | SRP (3.2) | PASS | Entity: id + position. MovementController: next-position computation only. Player: state + delegation (movement goes through `MovementController`; the clamp is listed in 3.5 step 2 as part of `player.update`). InputHandler: pointer -> `move`. Renderer: drawing only. GameScene: wiring only |
| 3 | ISP (3.1/3.3) | PASS | `interfaces.ts` matches 3.1 exactly. `Player implements IUpdatable, ICollidable, IMovable` (Player.ts:11), nothing else. Entity implements no interface, which matches the UML |
| 4 | Signatures (3.3) | PASS | Entity `+id`, `+position`. MovementController `+speed`, `+step(from, target, dt): Vec2`. Player `+radius`, `+alive`, `setTarget`, `stop`, `update`, `getBounds`. `dash` and `applyStun` are absent, as expected for later items. The additions are acceptable (see below) |
| 5 | Rules (2.1, 2.3, 2.4) | PASS | radius 14, 200 px/s, 2 px stop (config.ts:8-13). Straight line (MovementController.ts:27). Clamp keeps the whole circle in [14,946]x[14,626] (Player.ts:57-63). Start (480,320). Right button click (InputHandler.ts:19-21) and hold (InputHandler.ts:26-27). Context menu disabled (InputHandler.ts:18) |
| 6 | Failure conditions F1, F6, F7 | PASS | No throw paths. Clamp runs every update and in the constructor (F6). No Phaser in core (F7). The NaN edge case is noted in N3 |
| 7 | Architecture 2.7 / V3 | PASS | `grep -rni phaser src/core` finds only a comment in config.ts:1 ("no Phaser"), no import. No `Date`, `performance`, or `Math.random` in core. dt is passed in (GameScene.ts:28) |
| 8 | Frame order 3.5 steps 1, 2, 7 | PASS | GameScene.ts:29 input -> :30 `player.update(dt)` -> :31 `renderer.draw`. `score.update` and `hud.draw` come in item 7 |
| 9 | Tests V4 / V11 | PASS | V4: Player.test.ts:33-39 (200 px/s), :41-47 (straight diagonal), :49-58 (arrives within 2 px in distance/200 s, then stays still), :60-65 (does not arrive early), :87-92 (no overshoot with a large dt). MovementController.test.ts covers the 2 px boundary at :21-25. V11: Player.test.ts:103-118 (six off-arena targets, checked every frame), :120-123 (off-arena start), :125-134 (2000-frame fuzz with random targets and dt). Every core class has a test file (interfaces is type-only) |

### Developer additions beyond the UML: judgement
- `MovementController.stopDistance` and `hasArrived(from, target)`: **acceptable**. They put the 2.3 stop rule inside the class that owns movement (SRP) and do not conflict with `step`.
- `Player.getTarget()`: **acceptable**. It is a read-only accessor that returns a copy (Player.ts:26-28). 3.2 lists the target as Player state, and the Renderer uses it.
- Constructor parameters (start position, arena, injected `MovementController`, all defaulted): **acceptable**. They follow the testability intent of 2.7 and keep the `Player *-- MovementController` composition from 3.3.
- Static id counter in Entity (Entity.ts:5,11): **acceptable**. The doc requires only a unique id, and this produces one. See gap G4.
- `ArenaSize` type in config.ts:5 and `InputCommands` interface in InputHandler.ts:5: **acceptable**. Neither changes the 3.1 interfaces. ArenaSize is a data shape, and InputCommands is a game-layer adapter contract named after the 3.2 `move(target)` command. See gaps G3 and G5.

## Blocking issues
None.

## Non-blocking notes
- **N1 (scope/hygiene):** git status shows `../lab5/main.exe` staged as modified. It is outside this project and unrelated to item 2. The human should unstage it before committing this feature.
- **N2 (behavior beyond doc):** `Player.setTarget` clamps the target into the reachable area (Player.ts:31-33). This does not contradict 2.3 and it avoids pushing against the border forever. It is still a design decision the doc does not state (G1).
- **N3 (F6 robustness):** a non-finite `dt` or target (NaN) would make `position` NaN, and `Math.min/max` clamping does not recover from NaN (MovementController.ts:24-27, Player.ts:59-62). That would leave the player outside the arena without any error. Phaser deltas and pointer coordinates are finite in practice, so this is low risk. A finite guard would harden F1/F6.
- **N4 (dt cap):** GameScene.ts:28 does not cap dt. Movement is safe because it never overshoots, but backlog item 4 (F3) must handle large frame gaps. The developer already flagged this.
- **N5 (Renderer extra):** Renderer.ts:15-19 draws a target marker, which is not an entity. This is fine under 2.5 "visual polish" and still within the Renderer's drawing responsibility.
- **N6 (context menu):** InputHandler.ts:18 uses `scene.input.mouse?.disableContextMenu()`. If the mouse plugin is missing, the call is skipped silently. It is fine with the default config.
- **N7 (lifecycle):** The InputHandler subscribes to `POINTER_DOWN` and never unsubscribes. Phaser's InputPlugin removes listeners on scene shutdown, but recheck this when restart/GameOver flow arrives in item 7.

## Doc gaps (for the human architect)
- **G1:** 2.3 "stops when within 2 px": say whether the player snaps onto the target or stops wherever it first comes within 2 px, whether the target is cleared on arrival, and how targets outside the reachable area (within 14 px of an edge or outside the canvas) are handled.
- **G2:** 2.3 "Player position is clamped inside the arena": say whether this means the center or the whole circle. The code uses the whole circle, [r, W-r] x [r, H-r].
- **G3:** 3.3 uses an `arena` parameter (`Projectile.isOutside(arena)`, `WallSpawner.spawn(..., arena, ...)`) but 3.1 defines no Arena/ArenaSize type. Add one, or state where it lives (code currently has `ArenaSize` in core/config.ts).
- **G4:** 3.2/3.3 do not say how Entity `id`s are generated or whether ids reset per run.
- **G5:** 3.2 says InputHandler emits `move(target)` and `dash(cursor)` commands but does not name the receiving contract. State whether it is an interface in src/game or a reference to Player.
- **G6:** 3.3 UML does not list the stop distance or an arrival query on `MovementController`, or a target accessor on `Player`. Add them to the UML if they are intended.
- **G7:** No maximum `dt` is specified. Specify a cap or sub-stepping policy in 3.5 before backlog item 4.
- **G8:** Section 6 says a held right button keeps updating the target ("v1: yes"), but the doc is now v2 and 2.1 already says "click or hold". Mark this question as resolved.
