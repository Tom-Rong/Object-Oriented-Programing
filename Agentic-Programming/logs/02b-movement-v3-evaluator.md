# 02b - Movement v3 update - Evaluator report

**Overall verdict: PASS.** There are no blocking issues. Non-blocking notes and doc gaps are listed below.

Evaluated against DEVELOPMENT_DOC.md v3 (version table v3 row, 2.2, 2.3, 2.4, 2.7, 4.3 V3/V4/V11).
Scope: apply v3 values to backlog item 2 (movement). The previous evaluation is logs/02-movement-evaluator.md (PASS, v2).
Inspected: `git diff` of src/core/config.ts, src/main.ts, index.html, tests/{config,MovementController,Player}.test.ts;
unchanged src/core/{MovementController,Player}.ts, src/game/{InputHandler,Renderer}.ts, src/game/scenes/GameScene.ts.
For a sanity check only, I ran `npx vitest run` (4 files, 38 tests pass) and `npx tsc --noEmit` (no errors). The Tester still owns the formal V1/V2 check.

## Checks

| # | Check | Result | Notes |
|---|---|---|---|
| 1 | Scope | PASS | The only changes are config values, the Phaser scale config, the index.html layout, and tests. No new classes and no dash, stun, wall, projectile, or score code. `git status` shows only the files in the developer report plus DEVELOPMENT_DOC.md (see N1) |
| 2 | SRP (3.2) | PASS | No class responsibilities changed. config.ts is still pure data |
| 3 | ISP (3.3) | PASS | interfaces.ts and implemented interfaces are unchanged |
| 4 | Signatures (3.3) | PASS | No class, method or field signature changed |
| 5 | Rules: arena 1280x800 (2.3) | PASS | config.ts:2 `ARENA = { width: 1280, height: 800 }`. main.ts:8-9 uses ARENA for the game size. GameScene.ts:18 draws the arena from ARENA |
| 6 | Rules: Scale.FIT, centered (2.2, 2.3) | PASS | main.ts:13-16 sets `mode: Phaser.Scale.FIT` and `autoCenter: Phaser.Scale.CENTER_BOTH`. The game size stays 1280x800, so world coordinates are unchanged |
| 7 | Rules: speed 320 px/s, stop 2 px, radius 14 (2.3) | PASS | config.ts:8-11. MovementController.ts:7-8 and Player.ts:12 take their defaults from PLAYER |
| 8 | Rules: start (640, 400) (2.4) | PASS | config.ts:12 `start: { x: ARENA.width / 2, y: ARENA.height / 2 }` = (640, 400). This is asserted literally in config.test.ts:17 and Player.test.ts:20 |
| 9 | No stale v2 values | PASS | `grep -rnE "\b(960\|640\|480\|320\|200)\b" src tests index.html` finds only correct v3 uses: 320 as speed, (640, 400) as start, and 200 as an arbitrary y in Player.test.ts:28-29 (bounds test, not a v2 value) |
| 10 | index.html change | PASS | index.html:8-10: `#game` is 100vw x 100vh and html/body have `overflow: hidden`. FIT needs a sized parent to compute the scale. Phaser's autoCenter replaces the removed flex centering. The background color is unchanged. This does not conflict with 2.2 |
| 11 | Pointer input in world coordinates | PASS (static) | InputHandler.ts:20 and :27 use `pointer.worldX/worldY`. The Phaser ScaleManager maps DOM coordinates into game space under FIT, and the camera has no scroll or zoom, so clicks map to 1280x800 world points. This was not verified in a browser (see N2) |
| 12 | Failure conditions (2.6) | PASS | No new code paths. F6: the clamp now uses the 1280x800 ARENA. F7: see 13 |
| 13 | Architecture 2.7 / V3 | PASS | `grep -r "phaser" src/core` gives no output. A case-insensitive grep finds only the comment at config.ts:1 ("no Phaser"). The `scale` config lives in src/main.ts, outside core |
| 14 | Tests V4 (320 px/s, stops within 2 px) | PASS | MovementController.test.ts:8-11 (default 320 = PLAYER.speed) and :14-21 (travel = 320*dt, straight line, magnitude checked). Player.test.ts:39-45 (+320 px in 1 s, asserted as a literal), :47-53 (diagonal), :55-65 (arrives within 2 px, clears target, stays still), :67-72 (not early at 0.9 s), :75-85 (new: full-width crossing in (1280-28)/320 s, bounded on both sides), :110-113 (no overshoot). Coverage is at least as strong as v2 and is now stronger |
| 15 | Tests V11 (stays in arena, F6) | PASS | Player.test.ts: 8 off-arena targets relative to the 1280x800 arena, checked every frame (was 6). :143-154 (new: all four corners reachable and clamped to r). :156-159 off-arena start. :161-172 fuzz now scaled to the arena. Coverage is at least as strong as v2 |

## Blocking issues
None.

## Non-blocking notes
- **N1 (provenance):** DEVELOPMENT_DOC.md is modified in the working tree (the v3 row plus 2.2, 2.3, 2.4, and V4 edits). The developer report does not list it, and the content is the architect's v3 revision. I assume the human made this change. The developer must not edit the doc, so the human should confirm it and commit it separately from, or together with, this update.
- **N2 (manual check):** the scaled pointer mapping relies on standard Phaser ScaleManager behaviour and can only be checked statically. During the playtest, resize the window small and right-click near each corner to confirm the target marker lands under the cursor.
- **N3 (test style):** many Player tests now derive values from `PLAYER`/`ARENA`. If config.ts held a wrong value, these derived tests would still pass. That is acceptable only because config.test.ts:5-19, Player.test.ts:20/43, and MovementController.test.ts:9 pin the doc literals (1280, 800, 14, 320, 2, (640, 400)). Keep those literal assertions.
- **N4 (carried over):** N3 and N4 from logs/02-movement-evaluator.md (NaN robustness, no dt cap) still apply. v3 did not change them.

## Doc gaps (for the human architect)
- **G1:** 2.2 says the canvas is "scaled **down** to fit the browser window", but 2.3 mandates `Scale.FIT`, which also scales **up** on windows larger than 1280x800. The implementation follows 2.3. Clarify whether upscaling is intended. If it is not, add a max size, such as `scale.max = { width: 1280, height: 800 }`.
- **G2:** The doc does not specify the area outside the scaled canvas (letterbox color, scrollbars) or the host page layout. The developer chose a full-viewport `#game`, `overflow: hidden`, and the existing #111318 background. Consider recording this in 2.2.
- **G3:** The heading of 2.4 is still "Stun wall spawning (v2)", but its Player start row is now a v3 value. Also, the "Player start" rule arguably belongs in 2.3 rather than in the wall-spawning section.
- **G4:** The v3 row says "start moved to the new center". Make it explicit whether the start is *defined as* the arena center (as implemented, derived from ARENA) or the literal (640, 400). Today both are equal, so this has no effect now.
