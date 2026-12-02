# 02 - Movement - Developer report

## Task
Backlog item 5.2: `Entity`, interfaces, `MovementController`, `Player` + right-click movement.
Doc sections: 2.1 (right mouse input, context menu), 2.3 (player radius 14, speed 200 px/s,
straight line, stop within 2 px, arena clamp), 2.4 (start at 480, 320), 2.7 (architecture),
3.1 (interfaces), 3.2 / 3.3 (classes, UML), 3.5 steps 1, 2, 7 (frame order), 4.3 V4, V11.

## Plan
- Add the 3.1 interfaces verbatim in `src/core/interfaces.ts`; add player constants to `config.ts`.
- Core classes: abstract `Entity`, `MovementController.step(from, target, dt)`, `Player`
  (movement + arena clamp; no dash/stun).
- Game adapters: `InputHandler` (right click/hold -> `move(target)`, context menu disabled),
  `Renderer` (draws player), wire into `GameScene`.
- Vitest tests for every new core class, including V4 and V11.

## Files changed
| File | Doc section |
|---|---|
| `src/core/interfaces.ts` (new) | 3.1, verbatim |
| `src/core/config.ts` | 2.3 (radius 14, speed 200, stop 2 px), 2.4 (start 480, 320); adds `ArenaSize` type |
| `src/core/Entity.ts` (new) | 3.2 / 3.3: abstract, unique `id` (static counter), `position` |
| `src/core/MovementController.ts` (new) | 3.2 / 3.3: `speed`, `step(from, target, dt): Vec2`; 2.3 straight line, no overshoot, no move within 2 px |
| `src/core/Player.ts` (new) | 3.2 / 3.3: extends `Entity`, implements `IUpdatable`, `ICollidable`, `IMovable`; `radius`, `alive`, `setTarget`, `stop`, `update(dt)`, `getBounds()`; 3.5 step 2 (movement then clamp); 2.3 clamp (F6) |
| `src/game/InputHandler.ts` (new) | 3.2, 2.1: right-button pointerdown plus per-frame poll of held right button -> `move(target)`; `disableContextMenu()` |
| `src/game/Renderer.ts` (new) | 3.2: draws the player circle (and a small target marker) |
| `src/game/scenes/GameScene.ts` | 3.5 steps 1, 2, 7: input -> `player.update(dt)` (dt = delta / 1000) -> draw. Removed the "setup OK" placeholder text |

No Phaser import in `src/core` (checked with grep). Core reads no clock; `dt` is passed in.

## Later work (not built, per scope)
- `Player.dash(cursor, walls)` and `DashAbility` (backlog 6).
- `Player.applyStun(wall, from)`, `StunStatus`, and the "stunned" state (backlog 3).
- `InputHandler.dash(cursor)` command / Space key (backlog 6).

## Tests added
- `tests/Entity.test.ts` (3): position, unique ids, position is copied.
- `tests/MovementController.test.ts` (7): defaults 200 / 2, speed*dt along a straight line,
  no overshoot, no movement within 2 px (`hasArrived` boundary), dt <= 0, input not mutated, custom speed.
- `tests/Player.test.ts` (18): start at (480, 320), radius 14, alive, circle bounds, idle without target;
  **V4**: 200 px/s, diagonal straight line, arrives in distance/200 s within 2 px and stops, not early,
  retargeting, `stop()`, large dt no overshoot; **V11**: six off-arena targets keep the whole circle
  inside every frame, off-arena start is clamped, 2000-frame random target/dt fuzz stays inside.

## Build / test result
- `npm run build`: PASS (tsc 0 errors, vite build OK; existing chunk-size note only).
- `npm test`: PASS, 4 files, 29 tests.

## Design issues
1. **Stop rule ambiguity.** "Stops when within 2 px of the target" does not say whether the player
   snaps to the target. Implemented: if the remaining distance is <= speed*dt the player lands exactly
   on the target (no overshoot); if already within 2 px it does not move; the target is cleared once
   within 2 px.
2. **Targets outside the reachable area.** A click near the edge (closer than 14 px) can never be
   reached by a clamped player, so it would push against the border forever. `Player.setTarget`
   clamps the target to the reachable area. The doc should state this.
3. **Additions beyond the UML** (small, needed for the rules): `MovementController.stopDistance` and
   `hasArrived(from, target)`, `Player.getTarget()` (for rendering/tests), and constructor injection of
   start position, arena size and `MovementController` for testability. `Entity` ids come from a
   static counter; the doc does not specify how ids are generated.
4. **Clamp meaning.** "Player position is clamped inside the arena" is read as the whole circle
   staying inside (center in [14, 946] x [14, 626]).
5. **Scene field name.** `Phaser.Scene` already has a `renderer` property, so the scene field is named
   `entityRenderer`.
6. **Large frame gaps.** `dt` is not capped in `GameScene`. That is fine for movement (no overshoot),
   but backlog 4 may want a max `dt` or sub-steps for F3.
