# 07 - Score, HUD, Game Over - Developer report

## Task
Backlog item 7 (doc v10): `ScoreManager`, `HUD` and the Game Over screen.
Doc sections: 2.1, 2.2, 2.3 "Score details", "HUD", "Screens", 2.7, 3.1-3.3, 3.5 steps 4, 6 and 7, V10.

The architect changed the scope midway: no restart and no menu for now. `MenuScene` was never added, and the
old click-to-restart is removed. Reloading the page starts a new run.

## Plan
- Add `IStorage`, `ScoreManager` and the format functions to `src/core`, with tests.
- Add `BrowserStorage`, `HUD`, `PointerState` and `GameOverScene`.
- Wire them into GameScene, and remove the interim game over.
- Check the Phaser source, then run tests, build and a real browser.

## Files changed
| File | Doc section |
|---|---|
| `src/core/interfaces.ts` | 3.1: new `IStorage`, copied from the doc |
| `src/core/config.ts` | 2.2, 3.2: new `SCORE` (storage key, rounding tolerance) |
| `src/core/ScoreManager.ts` (new) | 2.3 Score details: time, high score, `commit()` |
| `src/core/format.ts` (new) | 3.2: `formatTime` rounds down, `formatCooldown` rounds up |
| `src/core/DifficultyManager.ts` | Comment only: it now names `ScoreManager.time` |
| `src/game/BrowserStorage.ts` (new) | 3.2: `IStorage` over `localStorage` |
| `src/game/HUD.ts` (new) | 2.3 HUD |
| `src/game/PointerState.ts` (new) | 3.2: "cursor known" and "right hold" flags, moved from `InputHandler` with the same rules |
| `src/game/InputHandler.ts` | 3.2: reads `PointerState`; no longer disables the context menu |
| `src/game/DebugTools.ts` | Comment only |
| `src/game/scenes/GameOverScene.ts` (new) | 2.3 Screens: result only, no prompt, no clicks or keys |
| `src/game/scenes/GameScene.ts` | 3.5: `score.time` replaces `elapsed`; a hit commits, pauses and opens the overlay |
| `src/main.ts` | 3.2: scene list; context menu disabled once per page load |

## Tests added
- `tests/ScoreManager.test.ts` (34): time, key, bad stored values, storage that throws on read and on write, equal time,
  commit once, two instances on one storage, difficulty driven by `score.time`.
- `tests/format.test.ts` (28): rounding, every tenth, float sums, bad input.

## Build/test result
- `npm test`: PASS, 19 files, 419 tests.
- `npm run build`: PASS, 0 TypeScript errors.
- No Phaser import in `src/core`.
- The Phaser scenes have no unit tests. I ran the dev build in headless Edge instead, with a temporary script:

| Check | Result |
|---|---|
| Space before the first pointer event | No blink, no cooldown |
| Right press in the bars | No movement, cursor still unknown |
| Space and right hold on the canvas | Both work |
| Context menu on the canvas | Blocked |
| Hit (forced by the script) | GameScene paused and dimmed, overlay shown, high score saved |
| Right button released during the overlay | Hold ends |
| Right press in the bars during the overlay | No hold |
| Space, P and left click during the overlay | Nothing happens |
| Page reload | High score is loaded |
| Restart, 3 times (called by the script) | Clean state, same number of listeners and drawn objects each time |
| Errors or warnings in the console | None |

## What the Phaser 3.90.0 source says
- `scene.pause()` and `scene.launch()` are queued. Both run one after the other before the next update, so no mouse event falls
  in between (ScenePlugin.js, SceneManager.js `processQueue`).
- A paused scene is still drawn, but gets no update, mouse or keyboard events (SceneManager.js `render`, Systems.js `canInput`).
  So `PointerState` must also be attached to the overlay.
- Scenes are drawn in list order, so GameOverScene is above GameScene.
- Shutdown removes a scene's mouse and keyboard listeners and drawn objects (InputPlugin.js, KeyboardPlugin.js, DisplayList.js).
- The keyboard queue is cleared every frame, so a key pressed in one scene does not reach the next (KeyboardManager.js `postUpdate`).
- `disableContextMenu: true` in the game config runs once, when the game starts. The old call added one more listener per restart.

## Design issues
1. **Keeping a high score that failed to save.** GameScene makes a new ScoreManager per run, so it would forget that score. I added an
   optional second constructor parameter, `sessionHigh` (default 0), which is not in the UML. It only matters once restart exists.
2. **Two open tabs.** Each tab loads the high score once, so a lower score from one tab can overwrite a better one from the other.
   The doc says to load once, so I left it.
3. **Page closed or reloaded mid-run.** The time is not saved, because only a hit commits. The doc does not cover it.
4. **HUD covers the bottom of the arena.** It is drawn above the entities, as the doc says, so it can partly hide a projectile there.
5. **Doc text still describes restart and menu** in 2.1, 2.2, 3.4, V12 and section 5. Section 6 says they do not apply for now.

## Manual check list
1. Open the page: the game starts at once, with no menu.
2. `Time` is at the bottom center above the blink bar and `Best` is at the bottom right. In a dev build, FPS is at the bottom left.
3. Press Space: the number counts down from 3.0, the bar fills, then `Blink ready` shows.
4. `Best` does not change during a run.
5. Get hit: the game freezes and dims, and `Game over`, `Time` and `Best` show. Both times match the HUD.
6. `New high score!` shows only when the old best was beaten.
7. On that screen, left click, right click, Space and P do nothing.
8. Reload: a new run starts and `Best` is kept.
9. Put `abc` in `localStorage` under `dodgeArena.highScore` and reload: `Best 0.0`.
10. Block site data in the browser: the game still runs and reaches game over.
11. Right-click and hold, drag off the canvas, release: works as before. A right press in the bars never moves the player.
12. Production build (`npm run preview`): no FPS text and no P key.

## Follow-up (architect: see-through HUD)
Doc section: 2.3 "HUD (v10)".

**Change:** only `src/game/HUD.ts`. All HUD text and the whole blink bar use `HUD_ALPHA = 0.5`. The bar's fill, background and frame
no longer overlap, so they do not add up to a solid look. The Game Over text stays opaque.

**Result:** `npm test` PASS (19 files, 419 tests). `npm run build` PASS (0 TypeScript errors). A browser screenshot with projectiles
placed under the HUD shows them through the text and the bar, and the text is readable. No console errors.

**Manual check 13:** projectiles passing under the time, the best score and the blink bar stay visible.

The 50% opacity was the architect's decision. The open questions from the first report were accepted by Claude as orchestrator,
not by the architect.

## Follow-up 2 (evaluator test gap)
`tests/format.test.ts`: added a test that `formatCooldown(0.1 + 0.2)` is `0.3`. It fails when line 12 of `format.ts` has no tolerance;
the line was then restored. `npm test` PASS (19 files, 420 tests).
