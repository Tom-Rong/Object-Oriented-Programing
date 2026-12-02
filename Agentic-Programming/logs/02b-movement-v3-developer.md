# 02b - Movement v3 update - Developer report

## Task
Apply the v3 doc revision (human playtest of backlog item 2) to the existing movement code.
Doc sections: version table v3 row, 2.2 (1280x800 canvas scaled to fit the window, aspect ratio
kept), 2.3 (arena 1280 x 800, `Scale.FIT` centered; player speed 320 px/s), 2.4 (player start
at arena center (640, 400)), 4.3 V4 (reaches target at 320 px/s, stops within 2 px), V11 / F6.

## Plan
- Change `ARENA` to 1280x800 and `PLAYER.speed` to 320 in `src/core/config.ts`; derive
  `PLAYER.start` from the arena center so it stays (640, 400).
- Add a Phaser scale config (`Scale.FIT`, `autoCenter: CENTER_BOTH`) in `src/main.ts`; make the
  `#game` parent fill the window so FIT has a size to fit into.
- Keep pointer mapping in world coordinates (`pointer.worldX/worldY`, unchanged), which Phaser's
  ScaleManager already converts from the scaled canvas to the 1280x800 game space.
- Rewrite the tests to derive from `ARENA`/`PLAYER` and assert the doc literals once
  (in `config.test.ts` and the headline V4/start assertions). Keep or strengthen V4 and V11.

## Files changed
| File | Doc section |
|---|---|
| `src/core/config.ts` | 2.3: `ARENA = { width: 1280, height: 800 }`, `PLAYER.speed = 320`; 2.4: `PLAYER.start = { x: ARENA.width / 2, y: ARENA.height / 2 }` = (640, 400) |
| `src/main.ts` | 2.2 / 2.3: `scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }`; game size still `ARENA.width x ARENA.height` |
| `index.html` | 2.2: `#game` is `100vw x 100vh` (FIT uses the parent size); body `overflow: hidden`; removed the old flex centering (Phaser now centers) |
| `tests/config.test.ts` | 2.3 / 2.4: asserts 1280x800, radius 14, speed 320, stop 2, start (640, 400) = arena center |
| `tests/MovementController.test.ts` | 2.3 / V4: default speed 320 (= `PLAYER.speed`); straight-line step derived from `PLAYER.speed * dt` |
| `tests/Player.test.ts` | 2.3, 2.4, V4, V11: all positions/targets derived from `PLAYER.start`, `PLAYER.speed`, `ARENA` |

No other code needed changes: `Player`, `MovementController`, `GameScene` and `InputHandler`
already read `ARENA`/`PLAYER` from config. `InputHandler` already uses `pointer.worldX/worldY`.
No Phaser import in `src/core`.

## Tests added / changed
- `config.test.ts`: 1 -> 3 tests (arena size, player constants, start = center).
- `MovementController.test.ts`: speed default now 320; step test asserts travel = 320 * dt.
- `Player.test.ts`: 20 -> 25 tests.
  - V4: 320 px/s along x and on a diagonal; reaches a target V px away in ~1 s (not before 0.9 s),
    stops within 2 px and clears the target; new: crosses the full 1280 px width in
    (width - 2r) / 320 s (not reached at 95 %, reached by 105 %).
  - V11: out-of-arena targets now relative to the 1280x800 arena, plus two more corner directions;
    new: the player can reach all four corners of the 1280x800 arena (clamped to r);
    random-target fuzz range scaled to the arena.
- No stale 960/640/480/320(as x)/200 values remain in tests (grep checked).

## Build/test result
- `npm run build`: pass (tsc no errors, vite build OK).
- `npm test`: pass, 4 files, 38 tests.
- Scaled pointer mapping not verified in a browser by me; it relies on Phaser's ScaleManager
  transforming pointer coordinates (standard behaviour with `Scale.FIT`). Worth a manual check
  in the playtest: right-click a corner at a small window size.

## Design issues
- Minor: the doc does not say what the page outside the scaled canvas looks like or require
  the parent element to fill the window; I made `#game` fill the viewport because `Scale.FIT`
  needs a sized parent. No doc change required.

## Size cap
- Doc: v3 row, 2.2, 2.3 (canvas scaled down to fit, never above 1280 x 800; centered on larger windows).
- `src/main.ts`: added `max: { width: ARENA.width, height: ARENA.height }` to the scale config,
  next to the existing `Scale.FIT` and `CENTER_BOTH`. Values come from `ARENA`, no literals.
- `index.html`: no change needed. `#game` already fills the viewport (100vw x 100vh), and
  `CENTER_BOTH` centers the canvas inside that parent, so at the 1280 x 800 cap it is centered
  with the page background (#111318) around it.
- `npm run build`: pass. `npm test`: pass, 4 files, 38 tests.
- Not verified in a browser; manual check suggested: on a window larger than 1280 x 800 the canvas
  stays 1280 x 800 and centered; on a smaller window it shrinks and keeps its aspect ratio.
