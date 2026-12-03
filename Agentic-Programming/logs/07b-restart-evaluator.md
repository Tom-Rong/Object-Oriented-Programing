# 07b - Restart button - Evaluator report

Doc: DEVELOPMENT_DOC.md v11.
Diff base: HEAD c9496a2 (uncommitted working tree). Developer log: logs/07b-restart-developer.md.

## Verdict: **PASS**

The code follows every v11 rule. There are a few small notes (Observations) and unclear doc lines (Doc gaps).

I read the code and the Phaser 3.90.0 source, and ran the tests and the build. I did not run it in a browser.

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only the button, one helper, one constant and a comment changed. No menu, no keyboard restart. Tests and all other source files are unchanged |
| SRP (3.2) | PASS | `GameOverScene` shows the result and starts the next run ("scene flow"). `isLeftPress` sits next to the existing `isRightPress` (Doc gap 1) |
| ISP (3.1) / signatures (3.3) | PASS | No interface or class in the diagram changed |
| 2.2 / look of the button | PASS | Below the results (GameOverScene.ts:13, y 580; the lowest text is at 490). Highlight :44-45, hand cursor :40. `setPollAlways` :42 makes the highlight work under a still mouse (InputPlugin.js `updatePoll`) |
| Only a left press on the button | PASS | The listener is on the button only (:49) and checks the button (:50, PointerState.ts:32). A press in the bars cannot hit it. No key listeners on this screen |
| 0.3 s delay | PASS | GameOverScene.ts:47, 51 and config.ts:73. The timer starts when the screen is created |
| One restart per press | PASS | `restarted` (:48, 50, 52) blocks a second press before the scenes change. After that the button is gone. The variable is new each time the screen opens |
| Scene order | PASS | `scene.start` queues "stop overlay", then "start GameScene" (ScenePlugin.js:216-217). Both run before the next update (SceneManager.js:557). GameScene is paused, so Phaser shuts it down and creates it again (SceneManager.js:1225-1231) |
| Clean state | PASS | GameScene.ts:55-79 rebuilds everything: time 0, blink ready, empty lists, player at the center with no target |
| The press does nothing else | PASS | Only right presses move the player (InputHandler.ts). The release after a restart does nothing |
| Cursor reset | PASS | Overlay shutdown sets the normal cursor (InputPlugin.js:3138), after the press was fully handled. A stopped scene is not polled, so the hand cannot come back |
| Right hold (2.1) | PASS | The flags are static, and the overlay listens too (GameOverScene.ts:25). Held through a restart: goes on. Released on the overlay: ends (PointerState.ts:51-55). A left press while right is held does not end it (:67). No gap between the scenes, because the switch is one synchronous step |
| Space and P on this screen | PASS | A paused scene ignores keys (KeyboardPlugin.js:736). The waiting keys are cleared each frame (KeyboardManager.js:264) and the new scene does not read them before that. `blinkPressed` and `pending` start fresh. A key held through the restart only sends repeats, which are ignored |
| High score | PASS | `sessionHigh` is kept (GameScene.ts:43, 144) and passed on (:55). Phaser reuses the same scene object |
| Leaks (F5) | PASS | Shutdown removes mouse listeners (InputPlugin.js:3134), key listeners (KeyboardPlugin.js:883), drawn objects (DisplayList.js:235) and text textures (Text.js:1546-1557). The poll setting stays on the overlay, but it is only a number |
| F1-F4, F6 | PASS | Game rules and frame order are unchanged. The first frame of a new run still uses the capped `dt` |
| 2.7 / F7 / V3 | PASS | `src/core` mentions Phaser only in two comments. `performance.now()` is in `src/game`, where 2.7 allows it |
| Tests | PASS | 2.7 asks for unit tests only for `src/core`, where just one constant was added. See Observation 1 |
| Tests run | PASS | 19 files, 420 tests. `npm run build`: OK, 0 TypeScript errors |

## FAIL items
None.

## Observations (not failures)
1. No unit test covers the button or the 0.3 s value. The developer checked them in a browser. V12 (restart works) still needs a human.
2. The 0.3 s is measured when the game handles the press. If the browser freezes briefly, a press made earlier could count as late.
   `pointer.event.timeStamp` would avoid this.
3. After a finger tap in the first 0.3 s, the button can stay highlighted. Only the look is affected.
4. config.ts:1 still says "v10". It should say v11.

## Doc gaps
1. **3.2 `PointerState`** lists only the two flags. The class also decides what is a right press (since v10) and now a left press.
2. **Touch and Ctrl + left click.** 2.1 says "left click", 2.3 "left press". Neither mentions a finger (restarts) or
   macOS Ctrl + left click (does not).
3. **Right press on the Game Over screen.** 2.3 says other buttons "do nothing", but 2.1 counts any press that starts on the canvas.
   In the code, a right press still held at restart moves the player. 2.3 "unless the right button is held, 2.1" supports this.
4. **Start of the 0.3 s** is not defined (created or first drawn). The difference is about one frame.
5. **Removed line.** v10 said state is built in `create()` and listeners are removed on shutdown. v11 drops this. The listener
   part is still in 3.2, but only for `PointerState`. Restart depends on both, so it is worth keeping.
6. **Labels.** The 2.3 row is still "Screens (v10)" although v11 changed it. 3.2 `PointerState` still says "later Menu too", which fits
   section 6 only if the menu is postponed, not dropped.
