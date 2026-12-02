# 03c Stun walls v5: Evaluator report

**Overall verdict: PASS.** There are no blocking issues. Non-blocking notes and doc gaps are listed below.

Scope: DEVELOPMENT_DOC.md v5 applied to backlog item 3 (v4 passed in logs/03b-stun-walls-v4-evaluator.md).
Inputs read: v5 row, 2.3, 2.4 (Lifetime, Once per wall, One at a time), 3.2 (`resolveWallStun` row), 3.3 StunWall line, 3.5 step 3, 4.3 V6/V7/V13, logs/03c-stun-walls-v5-developer.md, `git status`/`git diff`, and all v5 files.
Read-only checks I ran: `grep -rni phaser src/core` (only a comment in config.ts:1), `npx tsc --noEmit` (exit 0), `npx vitest run` (10 files, 135 tests passed).
Scope note: file mtimes show that Player.ts (19:38), WallSpawner.ts (19:37), StunStatus.ts, CollisionSystem.ts, Hazard.ts (19:13) and interfaces.ts (17:24) were not touched after the v4 evaluation (19:44). In v5 only StunWall.ts, config.ts, wallStun.ts (new), GameScene.ts, Renderer.ts and the listed tests changed.

## Checks

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Scope | PASS | The changes are limited to spent/markSpent, the 4.0 s lifetime, step 3 moved into `resolveWallStun`, the dimmer spent-wall drawing, and tests. Player, StunStatus, WallSpawner, CollisionSystem and interfaces are unchanged. No projectile, dash or score code was added |
| 2 | Rules: lifetime 4.0 s | PASS | config.ts:27 `lifetime: 4.0`. The StunWall.ts:23 default comes from config. The other values are unchanged: 32 px, 10.0 s, 120 px, 8 retries, max 1 (config.ts:23-28); stun 1.0 s and immunity 1.5 s (config.ts:17-18) |
| 3 | Rules: once per wall | PASS | StunWall.ts:18 `private isSpent = false`, :43-45 getter only, :48-50 `markSpent()` sets true. Nothing ever sets it back to false. The only writer in src is wallStun.ts:23 (grep). wallStun.ts:21 skips spent walls |
| 4 | Spent wall still expires at 4 s and still blocks the next spawn | PASS | `update`/`isExpired` (StunWall.ts:33-40) ignore spent. WallSpawner.ts:40 counts every non-expired wall, spent or not. Tests: StunWall.test.ts:97-106, WallSpawner.test.ts:241-248 |
| 5 | Rules: one at a time / timeline | PASS | Unchanged WallSpawner logic: skip before any rng call while a live wall exists. Timeline 10-14 / 20-24 / 30 s verified in WallSpawner.test.ts:312-330 |
| 6 | SRP (3.2) | PASS | StunWall owns its timer and spent state. `resolveWallStun` (wallStun.ts:14-26) does only 3.5 step 3. Player has no knowledge of spent (no reference in Player.ts). Renderer only reads `spent`. GameScene is wiring only |
| 7 | Free function vs class | PASS | 3.2 explicitly lists `resolveWallStun` as "(function)" in core/wallStun.ts. It has no state, so a free function is the right fit and matches the doc |
| 8 | Purity of resolveWallStun | PASS | Only type imports (wallStun.ts:1-3). No clock, rng or Phaser. Collision is injected. Side effects are only the doc-mandated `applyStun` and `markSpent` |
| 9 | ISP (3.1, 3.3) | PASS | interfaces.ts is unchanged. StunWall still `extends Hazard implements IStunning, IUpdatable` (StunWall.ts:12), matching the 3.3 realizations. The Player implements list is unchanged |
| 10 | Signatures (3.3) | PASS | StunWall exposes `w`, `h`, `stunDuration`, `remaining`, `spent`, `update(dt)`, `isExpired()` and `markSpent()`, which matches `+w +h +stunDuration +remaining +spent +update(dt) +isExpired() +markSpent()`. `spent` is a public read-only accessor, so it reads as a public `+spent` member. I accept this because the UML does not specify mutability and 2.4 requires that only the stun can make a wall spent. `resolveWallStun(player, walls, collision)` matches 3.5 step 3 exactly |
| 11 | 3.5 step 3 semantics | PASS | wallStun.ts:18 returns early unless `canBeStunned()` (not stunned or immune). :21 picks the first non-spent touching wall. :22 calls `applyStun`. :23 calls `markSpent()` only when it returned true |
| 12 | 3.5 frame order (GameScene) | PASS | GameScene.ts:50 input (1), :53 `player.update` (2), :56 `resolveWallStun` (3), :59-64 spawn check, then `wall.update`, then remove expired (wall part of 4), :67 draw (7) |
| 13 | F4 no stun-lock | PASS | The immunity gate is unchanged (Player.ts:56-59 `canBeStunned`, applyStun refuses). Once per wall adds a second guard. Tests: PlayerStun.test.ts:246-262 (a second wall touched while stunned or immune stays unspent and stuns only at 2.5 s), :264-284 and :286-302 (a fresh wall every frame still gives at least 1.5 s between stuns), wallStun.test.ts:61-81 |
| 14 | F5 bounded objects | PASS | GameScene.ts:63-64 updates and filters every frame. With max 1 and a 4 s lifetime, there is at most 1 wall. PlayerStun.test.ts:358-381 (no wall older than 4 s, none in the gap), StunWall.test.ts:133-166 |
| 15 | F6 arena bounds | PASS | The stun never moves the player: `frame()` asserts an unchanged position (PlayerStun.test.ts:26). Clamping is unchanged. V11 tests :306-354, including a 600 s fuzz with real v5 spawning |
| 16 | F7 / rule 2.7 / V3 | PASS | `grep -rni phaser src/core` matches only the "no Phaser" comment in config.ts:1. There is no `Math.random`, `Date` or `performance` in src/core. rng stays in GameScene.ts:22 |
| 17 | F1 | PASS | No new throw paths. `walls.find` on an empty array returns undefined, which is handled (wallStun.ts:22). tsc is clean |
| 18 | Tests use the real resolveWallStun | PASS | PlayerStun.test.ts:5, :22-28 `frame()`, :337 fuzz, and wallStun.test.ts all import the production function. No copy of the step-3 logic is left in the tests |
| 19 | Tests V6 | PASS | 1.0 s stun (PlayerStun.test.ts:83-104), frozen in place on every frame and on every face/corner (:26, :67-81), 1.5 s immunity (:116-128, :246-262), once per wall (:163-244, wallStun.test.ts:33-59, :83-91, including a whole 4 s life standing on the wall = exactly 1 stun) |
| 20 | Tests V7 | PASS | Alive at 3.9/3.99 s, expired at 4.0 s with exact 0.5 s steps and at 4.01 s (StunWall.test.ts:133-157). List removal at 4 s in the loop (PlayerStun.test.ts:358-381) |
| 21 | Tests V13 | PASS | 10 s checks (WallSpawner.test.ts:28-66), 120 px ring and fit-in-arena with a scripted rng (:68-176), one at a time with 0 rng calls (:216-276), and the 10/14/20 s timeline (:312-330) |
| 22 | Tests V11 with the doc values | PASS | Edge/corner cases use `PLAYER.radius` and `ARENA` (PlayerStun.test.ts:306-322). The fuzz uses the default WallSpawner (10 s, 4 s, max 1) |
| 23 | Nothing still needed was dropped | PASS | The v4 F4 tests that relied on one wall stunning repeatedly were replaced by fresh-wall-per-frame versions that check the same 1.5 s guarantee. The V6 freeze, V11, V7, ring, retry, overlap (cap 4) and timing tests are all still present. config.test.ts:26-28 asserts the full WALL object with 4.0 |

## Blocking issues
None.

## Non-blocking notes
- **N1 (stale developer note):** The developer "Design issue 1" says `resolveWallStun` is missing from 3.2. The v5 doc already lists it in 3.2. It is still missing from the 3.3 diagram (see G1).
- **N2 (Renderer fade, carried over):** Renderer.ts:34 `alpha = min(1, 0.35 + remaining)` fades over the last 0.65 s, not "the last second" as the comment says. This is cosmetic (priority 5) and not covered by any doc rule.
- **N3 (wallStun.ts:20):** The early return when the player bounds are not a circle is a defensive type narrowing. Player.getBounds always returns a circle, so the branch is unreachable. This is harmless.
- **N4:** `StunWall.remaining` is still a public mutable field (StunWall.ts:17), so in theory outside code could change the lifetime. This predates v5. The UML `+remaining` allows it, and no code writes to it outside StunWall.
- **N5:** The implementation checks `canBeStunned()` before it looks for a wall. 3.5 step 3 words it the other way round (check the walls, then the player). The observable behavior is the same, and nothing is marked spent while the player is stunned or immune, which is covered by tests.

## Doc gaps (for the human architect)
- **G1:** The 3.3 class diagram does not show `resolveWallStun` or its dependencies on Player, StunWall and CollisionSystem. Consider adding it as a note or as a function stereotype box.
- **G2:** 3.3 shows `+spent` without saying whether it is read-only. 2.4 implies that only a stun makes a wall spent. Consider marking it read-only in the diagram (for example `+spent: boolean {readOnly}`) to lock in the getter design.
- **G3:** 2.4 "No overlap" says "existing wall". It does not say whether a spent but alive wall counts. The code counts it, which is consistent with "stays visible until it expires". This only matters if the cap is raised above 1.
- **G4:** 3.5 step 3 does not say which wall wins when several non-spent walls touch the player in the same frame. The code takes the first one in the list and spends only that one (tested in wallStun.test.ts:52-59). This only matters if the cap is raised above 1.
- **G5 (carry-over from v4 G2):** 3.3 still omits `Player.isStunned/isImmune/canBeStunned/getTarget` and the CollisionSystem helpers that the code uses.
