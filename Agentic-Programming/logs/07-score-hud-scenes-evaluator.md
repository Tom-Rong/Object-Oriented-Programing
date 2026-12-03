# 07 - Score, HUD, Game Over - Evaluator report

Doc: DEVELOPMENT_DOC.md v10.
Diff base: HEAD c762a5c (uncommitted working tree). Developer log: logs/07-score-hud-scenes-developer.md.

## Verdict: **PASS**

The code follows every v10 rule. There is one small test gap (Observation 1) and a few leftover doc lines (Doc gaps).

I read the code and the Phaser 3.90.0 source, and ran the tests, the build and 24 mutations in a temp copy.
I did not run it in a browser.

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only score, HUD and game over. No MenuScene, no restart. The old click-to-restart is gone |
| SRP (3.2) | PASS | Each new class does the one job listed. `GameOverScene` only shows the result |
| ISP (3.1) | PASS | `IStorage` copies the doc exactly (interfaces.ts:14). Other interfaces did not change. `ScoreManager` implements only `IUpdatable`, `BrowserStorage` only `IStorage` |
| Signatures (3.3) | PASS | `time`, `high`, `update`, `commit() bool` match. The extra `sessionHigh` parameter is in the 2.3 text |
| 2.1 inputs | PASS | The game-over screen has no input actions, as section 6 allows. The context menu is turned off once (main.ts:21, MouseManager.js:261) |
| 2.2 outputs | PASS | HUD, game over screen and storage key (config.ts:67). No prompt, since it is deferred |
| 2.3 Score details | PASS | Time includes the hit frame (GameScene.ts:100, before :125). Loads once (ScoreManager.ts:18). `commit()` once, only if higher (:37-39). Saves `String(time)` (:42). Bad values count as 0 (:53) |
| Storage failures | PASS | Both calls are inside try/catch (ScoreManager.ts:41-45, 51-56). BrowserStorage.ts:9,13 look up `localStorage` inside them. `sessionHigh` is kept at GameScene.ts:144 |
| 2.3 HUD | PASS | Texts and positions (HUD.ts:26-36). Time rounds down, cooldown up. Depth 10 is above the entities. Text alpha 0.5 (:61). Bar parts are 0.5 and do not overlap (:47-53), so nothing adds up to solid |
| 2.3 Screens | PASS | Opens in GameScene (main.ts:23). Hit: commit, pause, launch (GameScene.ts:141-148). A paused scene is still drawn (SceneManager.js:593). The overlay is drawn on top and shows all four texts (GameOverScene.ts:25-29) |
| Pause timing (Phaser) | PASS | `pause` and `launch` wait in a queue and both run before the next update (SceneManager.js:557), so no update runs after the hit. A press before that only reaches a dead player (GameScene.ts:68, Player.ts:84) |
| Input while paused | PASS | Paused scenes get no mouse or keys (Systems.js `canInput`), so Space and P do nothing |
| Restart-ready | PASS | All run state is built in `create()` (GameScene.ts:55-79). `sessionHigh` stays on purpose. Phaser removes mouse listeners at shutdown (InputPlugin.js:3134), and key listeners are removed too (InputHandler.ts:39) |
| PointerState keeps the input rules | PASS | Same conditions and same event list as the old InputHandler, and it runs before InputHandler (GameScene.ts:64, 66). Bars presses: PointerState.ts:41-45. Hold until release anywhere: :46-50, 61. Cursor known only over the canvas: :55. Also attached to the overlay (GameOverScene.ts:23) |
| 3.5 frame order | PASS | Steps 0-7 in order (GameScene.ts:82-133). Off-screen removal and drawing also run on the hit frame |
| Difficulty timing | PASS | Same sum at the same point: `elapsed += dt` became `score.update(dt)`. `dt` is never negative or NaN (frameTime.ts:8) |
| F1, F2 | PASS | Bad storage cannot crash. HUD text is redrawn only when it changes (Text.js `setText`) |
| F3-F6 | PASS | Hit check, stun, removal and clamp code are unchanged |
| 2.7 / F7 / V3 | PASS | `grep -rni phaser src/core` finds two comments and no imports |
| Dev tools not in production | PASS | In a fresh build, `FPS: --` and `keydown-P` are absent. Only a call on a `null` field is left |
| Tests (V10, rules) | PASS | 22 of 24 mutations caught. One survivor (`value > 0` check removed) changes nothing, because `Math.max(..., 0)` also turns negatives into 0. The other is Observation 1 |
| Tests run | PASS | 19 files, 419 tests. `tsc --noEmit`: 0 errors. `vite build` to a temp folder: OK |

## FAIL items
None.

## Observations (not failures)
1. **Test gap.** The rounding tolerance in `formatCooldown` is right (format.ts:12), but removing it fails no test.
   The test in tests/format.test.ts never has a number slightly above a tenth. At 60 fps, 29 frames of each 3 s countdown would then
   read 0.1 s too high. Fix: test that `formatCooldown(0.1 + 0.2)` gives `0.3`.
2. Scenes, HUD, PointerState and BrowserStorage have no unit tests. The developer checked them in a browser. Check them by hand too
   (V10, V12).
3. In dev builds the FPS counter stops at game over, because GameScene is paused. The doc does not say it must keep running.
4. Two open tabs can overwrite each other's high score (developer's issue 2). The doc says "loaded once", so this follows it.
5. If a save fails, a later, lower run does not try to save the old high again. The doc does not ask for it.

## Doc gaps
1. **Section 6 does not list every restart or menu leftover.** It covers 2.1, 2.2 and V12. Also out of date for now: 2.1 "through a
   restart", 2.3 "a restart does not reset this", 3.4 UC1 "Start run" and UC4 "Restart", section 5 item 7 "Menu", and `MenuScene` in 3.2.
2. **What is confirmed is unclear.** The v10 row and section 6 say all defaults are pending, but the architect has since asked for the
   50% opacity and accepted the open questions (developer log). The v10 row does not mention the opacity.
3. **3.3** shows neither the `sessionHigh` constructor parameter nor `BrowserStorage`, the class that implements `IStorage`.
4. **2.3 HUD** says `Best` does not change during a run. It does not say that the HUD behind the overlay shows the new high. It does now.
5. The time is not saved when the page is closed mid-run (developer's issue 3). The doc does not cover it.
