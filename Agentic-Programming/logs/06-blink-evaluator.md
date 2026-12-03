# 06 - Blink (teleport) - Evaluator report

Doc: DEVELOPMENT_DOC.md v9.
Diff base: HEAD 823d5dd (uncommitted working tree). Developer log: logs/06-blink-developer.md.

## Verdict: **PASS**

No rule is broken. One rare input problem is not covered by the doc and needs an architect decision (Doc gap 1).

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only item 6 and the v9 hit-order fix. No HUD or score code was added |
| SRP (3.2) | PASS | `BlinkAbility` only tracks the cooldown and finds the landing point. The arena clamp is in `Player.blink` (Player.ts:87). `moveProjectiles` and `removeOutsideProjectiles` do one job each |
| ISP | PASS | `BlinkAbility` implements no interface, as in 3.3. `interfaces.ts` is unchanged |
| Signatures (3.3) | PASS | `BlinkAbility` and `Player.blink` / `blinkRemaining` match. `Player *-- BlinkAbility` is at Player.ts:26 |
| 2.1 inputs | PASS | Space blinks toward the cursor. Stunned presses are refused (Player.ts:84) |
| 2.3 Blink details | PASS | Range, landing point and null cases: BlinkAbility.ts:30-39. Tolerance: :45. Clamp, clear target: Player.ts:87-88. Cooldown also ticks while stunned: :100. One blink per press: InputHandler.ts:56. New run starts ready: GameScene.ts:56 |
| 2.3 Blink vs ring | PASS | Step 3 is unchanged and only sees the landing spot. The 18 px limit is tested (17 and 18 stun, 18.01 does not) |
| 2.3 Blink vs projectiles | PASS | `playerStart` is read after the blink (GameScene.ts:86-87). No invulnerability |
| Hits before removal (3.5 steps 5-6, F3) | PASS | Order is move (GameScene.ts:119), check (:122), remove (:126). Removal runs on a hit too. No use of `updateProjectiles` remains |
| 3.5 step 1 | PASS | Move first, then blink (InputHandler.ts:46-53) |
| Space before the first pointer event | PASS (see Doc gap 1) | Checked in Phaser 3.90.0. `Pointer.event` starts undefined (Pointer.js:70). Mouse up, down, move and wheel set it (:602, 646, 696, 729), and so do the four touch handlers (:764, 796, 822, 858). Only `reset()` clears it (:1208), and only `resetPointers()` calls that (InputPlugin.js:3168). We never call it. Pointers belong to the game, so a restart keeps the value |
| Listener cleanup on restart | PASS | The Space listener is removed on SHUTDOWN (InputHandler.ts:39-41). Phaser also calls `removeAllListeners` for pointers (InputPlugin.js:3134) and keys (KeyboardPlugin.js:883) |
| Presses during game over | PASS | GameScene.ts:80 returns before `inputHandler.update()`. A press only sets a flag on the old handler, and restart builds a new one. The command also checks `gameOver` (:68) |
| F1, F2 | PASS | No new loops or throws. NaN and infinite cursors are ignored (BlinkAbility.ts:35) |
| F4 | PASS | A blink does not touch stun or immunity |
| F5 | PASS | Removal runs every live frame |
| F6 | PASS | Clamped right after the blink and again in `update` |
| 2.7 / F7 | PASS | `grep -rni phaser src/core` finds two comments (config.ts:1, frameTime.ts:4) and no imports |
| V5 and V11 tests | PASS | I broke the code on purpose in a scratch copy, 14 ways. Tests caught 13. The other (`<=` to `<` at exactly 150 px) gives the same landing point in the tested case, so it is not a real gap |
| Tests run | PASS | 17 files, 357 tests. `tsc --noEmit`: 0 errors. `vite build` to a scratch folder: OK |

## FAIL items
None.

## Observations (not failures)
1. The input layer has no unit tests (key repeat, first pointer event, restart). It needs a browser, so check it in V12.
2. The game-over drop and the order of calls in GameScene were checked by reading. Tests copy that order, so a swap inside GameScene itself would not fail a test.
3. README.md:6 still says "press Space to dash".
4. InputHandler.ts:16 says "first mouse event". The doc says pointer event (touch counts too). Comment only.
5. The developer log's last line ("the doc says move or button") is out of date. The doc now lists wheel and touch.

## Doc gaps
1. **Cursor outside the canvas.** Phaser updates `worldX/worldY` only when the pointer is inside a camera (CameraManager.js:510, InputManager.js:905).
   Phaser also hears clicks on the window outside the canvas (MouseManager.js `onMouseDownWindow`). So if the very first event is
   a click in the bars beside the canvas, `Pointer.event` is set (InputHandler.ts:57 passes) while `worldX/worldY` are still (0, 0).
   Space then blinks toward the top-left corner and uses the cooldown. It stays wrong until the mouse enters the canvas.
   Later, a cursor outside the canvas means "last position inside". This is from reading Phaser, not a browser run.
   2.3 counts any button event and does not mention the bars, so it is not a FAIL. The developer's
   claim that (0, 0) cannot be used by mistake is not fully true. Suggested rule: the first event must be over the canvas.
2. **2.4 "Warning (arming)"** says the player "can't leave the cage during the warning". That is true for walking only: a blink can leave it. Say "by walking".
3. **3.5 step 2** lists "stun timers" but not the blink cooldown, which 2.3 says ticks there.
4. **3.5 step 1** says the blink is ignored "while stunned". 2.3 lists more cases (dead, on cooldown, cursor on the player, unknown cursor).
5. 2.3 does not cover a NaN or infinite cursor. The code ignores it without using the cooldown.
6. 2.3 does not say if the blink's own frame counts toward the 3.0 s. It does here, because step 2 runs after step 1. A press in the frame where a stun or cooldown ends is still refused.
7. The 2.3 "Base spawn interval" row still says "Until item 5". Item 5 is done.
8. The 3.3 `Player` box leaves out public methods that exist: `getTarget`, `isStunned`, `isImmune`, `canBeStunned` (older gap).
9. The v9 defaults are still pending confirmation (sections 0 and 6).

---

## Re-check: click outside the canvas (Doc gap 1)

### Verdict: **PASS**

The architect changed 2.3: the first pointer event must be over the canvas. I compared the code with the copy I kept
from my first check. In `src` and `tests`, only `src/game/InputHandler.ts` changed. Touch screens were out of scope.

| Check | Result | Why |
|---|---|---|
| Click in the bars only: Space stays off | PASS | Phaser sends `POINTER_DOWN_OUTSIDE` / `POINTER_UP_OUTSIDE`, which we do not listen to (InputPlugin.js `processDownEvents`, `processUpEvents`) |
| Bars click, then move onto the canvas: Space turns on | PASS | Phaser sets `worldX/worldY` and `pointer.camera` first (`hitTestPointer`), then sends `POINTER_MOVE`. The flag turns on at InputHandler.ts:41 |
| Restart keeps it | PASS | The flag is static (InputHandler.ts:25). The pointer also keeps its position |
| Real cursor at (0, 0) works | PASS | The flag never looks at the position. Phaser's inside test includes the edges (geom/rectangle/Contains.js) |
| No listener leak | PASS | Phaser removes all pointer listeners at shutdown (InputPlugin.js:3134). The Space listener is removed at InputHandler.ts:49-51. Restart adds one new set |
| Nothing else broke | PASS | Move, Space and game-over code is unchanged |
| Tests and build | PASS | `npm test`: 17 files, 357 tests. `npm run build`: 0 TypeScript errors |

Checked by reading Phaser 3.90.0, not in a browser. Test it by hand in V12.

### Observation (older, not about blink)
A right-click held in the bars still sends a move command, using the last position inside the canvas (InputHandler.ts:58).
Right after page load that is (0, 0), so the player walks to the top-left corner. This code was there before item 6, and 2.1
does not cover it. The architect should decide.

---

## Re-check 2: right-click outside the canvas (doc 2.1)

### Verdict: **PASS**

Compared with the copy from my first check, only `src/game/InputHandler.ts` differs in `src` and `tests`.
I read Phaser 3.90.0 and ran 28 checks of the real `InputHandler` with a fake Phaser in the system temp folder. All 28 passed.
This was not run in a browser.

| Check | Result | Why |
|---|---|---|
| Press in the bars, then drag onto the canvas: never moves | PASS | Only `POINTER_DOWN` starts a hold (InputHandler.ts:42-47). Phaser sends `POINTER_DOWN_OUTSIDE` for the bars |
| Hold dragged off the canvas keeps going | PASS | The cursor position stays at the last point on the canvas (:78) |
| Release anywhere ends it | PASS | Both "up" events end it (:53-55). If a release was missed, the next mouse event ends it |
| Release, then bars press, between frames or during game over | PASS | Phaser sends these events at once, also during game over (Systems.js `canInput`) |
| Hold survives a restart | PASS | `holding` is static (:28) |
| Other buttons do not start or end a hold | PASS | Left, middle and side buttons tested |
| Phaser event and Space listeners do not leak | PASS | The count is the same after 50 fake restarts. Phaser removes its listeners at shutdown (InputPlugin.js:3134) |
| Blink and first pointer event | PASS | Same rules as before, tested again |
| A click still moves in the same frame | PASS | The press sends the move at once (:46) and each frame repeats it (:78) |
| Tests and build | PASS | `npm test`: 17 files, 357 tests. `npm run build`: 0 TypeScript errors |

### Observation (older, not a FAIL)
`disableContextMenu()` (InputHandler.ts:35) adds one browser listener to the canvas on every restart. Phaser never removes it
(MouseManager.js:285-294). It does no visible harm, but the count grows. This was there before item 6.
Calling it once per page load would fix it. GameScene.ts:26-27 says listeners are never duplicated, which is not true for this one.
