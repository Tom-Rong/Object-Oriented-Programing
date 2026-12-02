# 03c Stun walls v5: Developer report

## Task
Apply DEVELOPMENT_DOC.md v5 to backlog item 3 (stun walls), which had passed under v4.
- Doc sections: v5 row; 2.4 "Lifetime" (4.0 s), "Once per wall", "One at a time" (timeline up 10–14 s, next at 20 s); 3.3 `StunWall { +spent +markSpent() }`; 3.5 step 3; 4.3 V6 (each wall stuns at most once) and V7 (walls removed after 4 s); V13 timeline.

Plan:
- Add a `spent` flag (false at spawn) and `markSpent()` to `StunWall`, and set the lifetime to 4.0 in config.
- Move the 3.5 step-3 wiring into a tiny pure core function. GameScene calls it and the tests run the real code instead of a copy.
- Draw spent walls grey and dim in Renderer.
- Update the tests for V6 once-per-wall, F4, V7 (4 s) and V13 (10/14/20 s), and keep the existing V6 freeze, F4, V11 and V4 coverage.

## Files changed
| File | Doc section |
|---|---|
| `src/core/StunWall.ts` | 3.3 / 2.4 "Once per wall": private `isSpent = false`, read-only getter `spent`, idempotent `markSpent()`. Only StunWall can change its spent state. |
| `src/core/config.ts` | 2.4 "Lifetime": `WALL.lifetime` changed from 8.0 to 4.0. Header now says v5. |
| `src/core/wallStun.ts` (new) | 3.5 step 3: `resolveWallStun(player, walls, collision): StunWall \| null`. If `player.canBeStunned()`, it finds the first wall that is **not spent** and touches the player (`circleRect`), calls `player.applyStun(wall)`, and calls `wall.markSpent()` only if that returns true. It returns the wall that stunned, or null. |
| `src/game/scenes/GameScene.ts` | 3.5 step 3: the inline check is replaced by `resolveWallStun(this.player, this.walls, this.collision)`. |
| `src/game/Renderer.ts` | Optional visual: spent walls are drawn with a grey fill at lower opacity and a thinner grey edge. The existing fade-out over the last second is kept. |

`Player`, `StunStatus`, `WallSpawner`, `CollisionSystem` and `interfaces.ts` are unchanged. Player knows nothing about `spent`.

### Choice: extract step 3 into a pure function
I chose **yes**. `resolveWallStun` has 6 lines of logic and one job: wiring Player and StunWall for one frame. It is a free function, not a new class, because it holds no state. Putting it in `CollisionSystem` would mix geometry with stun rules, and putting it in `Player` would make Player know about `spent`. The `frame()` helper in `tests/PlayerStun.test.ts` now calls `player.update(dt)` and then the real `resolveWallStun`, so the loop tests run the same code as GameScene.

## Tests added or updated
- `tests/wallStun.test.ts` (new, 9 tests):
  - No contact or no walls returns null.
  - A touching unspent wall stuns, clears the target, leaves the position unchanged and is marked spent.
  - A spent wall is ignored.
  - A spent wall is skipped in favor of an unspent wall that also touches the player.
  - Only one wall is spent per stun.
  - While the player is stunned or immune, nothing is stunned or spent (F4), and that wall can still stun after immunity.
  - The same wall is ignored after immunity.
- `tests/StunWall.test.ts` (13 tests):
  - Lifetime is 4.0 (V7): alive at 3.9 s and 3.99 s, expired at 4.0 s with exact 0.5 s steps and at 4.01 s. `remaining` is clamped at 0.
  - `spent` is false at spawn.
  - `markSpent` works and can be called again safely.
  - Spent state is per wall.
  - A spent wall still counts down and expires at 4 s.
  - Expiry does not mark a wall spent.
  - `spent` can't be assigned from outside.
- `tests/PlayerStun.test.ts` (19 tests):
  - `frame()` now uses `resolveWallStun` and still asserts that the position is unchanged on every frame (V6 freeze).
  - New once-per-wall tests (V6):
    - Walking into a wall marks it spent.
    - After immunity the player walks back over the spent wall with 0 stuns.
    - Standing on a default 4 s wall for its whole life (including step 4 removal) gives **exactly 1 stun**. This holds even though the player can be stunned and touches the wall for more than 1 s after immunity.
    - Re-targeting into a long-lived wall for 20 s gives 1 stun.
    - A fresh wall still stuns after the old one is spent.
  - F4:
    - A second wall touched while the player is stunned or immune stays unspent and stuns only about 2.5 s after the first stun.
    - Standing still, and re-targeting every frame, with a **fresh wall under the player each frame** still gives at least 1.5 s free between stuns. These replace the v4 tests that relied on one wall stunning repeatedly, which v5 no longer allows.
  - V11: the fuzz test now uses real v5 spawning and asserts that each wall stuns at most once.
  - V7: no wall is older than 4 s, there are no walls between 4 s after a spawn and the next check, and at 60 s only the newest wall remains.
- `tests/WallSpawner.test.ts` (32 tests):
  - V13 timeline: up 10–14 s, none at 14.1, 17.0 or 19.9 s, up 20–24 s, up at 30.1 s, about 9 s up in 31 s.
  - With the defaults, a check never finds a live wall.
  - New test: a spent wall that is still alive blocks the spawn.
  - The lifetime constants were updated to 4.
- `tests/config.test.ts`: asserts `lifetime: 4.0`.
- The V4 movement tests (`MovementController`, `Player`) are unchanged and still pass.

## Build/test result
- `npm run build`: **PASS**. `tsc --noEmit` reports zero errors and the vite build succeeds.
- `npm test`: **PASS**. 10 files and 135 tests passed: StunWall 13, wallStun 9, PlayerStun 19, WallSpawner 32, config 5, Player 25, StunStatus 9, CollisionSystem 13, MovementController 7, Entity 3.
- V3: `grep phaser src/core` finds nothing.

## Design issues
1. **`resolveWallStun` is not in the doc's class tables (3.2/3.3).** It is a stateless free function in `src/core/wallStun.ts` that implements 3.5 step 3. The doc could mention it in 3.5, or list it as a helper next to CollisionSystem, so the Evaluator doesn't flag it as unlisted.
2. **`spent` is a read-only getter, not a public field.** The UML shows `+spent`, and reading it works as shown. Only `markSpent()` can set it, which keeps StunWall in charge of its own state.
3. **No-overlap rule (carried over from v4):** it still can't happen with a cap of 1, and is tested with a cap of 4.
