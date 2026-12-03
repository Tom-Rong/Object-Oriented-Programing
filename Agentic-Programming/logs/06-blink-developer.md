# 06 - Blink (teleport) - Developer report

## Task
Backlog item 6 (doc v9): `BlinkAbility`, `Player.blink`, the Space key, and GameScene wiring.
Doc sections: 2.1, 2.3 "Blink ..." rows, 2.7, 3.2, 3.3 UML, 3.5 steps 1-3 and 6, 4.3 V5 and V11.

The task began as a dash and the architect changed it to a blink midway. No dash code had been
saved, so nothing had to be removed. `resolveDash`, `circlePathRing` and `dashFrom` do not exist.

## Plan
- Add the blink constants to `config.ts`.
- Write `BlinkAbility` (cooldown and landing point) and use it inside `Player`.
- Make Space send a blink command after the move command.
- In GameScene, record `playerStart` after the blink.
- Add tests, then run `npm test` and `npm run build`.

## Files changed
| File | Doc section |
|---|---|
| `src/core/config.ts` | 2.3 Blink rows: new `BLINK` (range 150, cooldown 3.0, tolerance 1e-9) |
| `src/core/BlinkAbility.ts` (new) | 3.2, 3.3, 2.3 Blink details: `range`, `cooldown`, `remaining`, `canBlink()`, `use(from, cursor)`, `update(dt)` |
| `src/core/Player.ts` | 3.2, 3.3: `blink(cursor)` (refused when stunned or dead, clamped to the arena, clears the target) and `blinkRemaining()`. The cooldown runs in `update`, also while stunned |
| `src/game/InputHandler.ts` | 2.1, 3.5 step 1: Space sends one blink per press, after the move command. Key repeat is ignored and page scroll is prevented. Presses during game over are dropped |
| `src/game/scenes/GameScene.ts` | 3.5 steps 1 and 6: blink command wired; `playerStart` is now read after input |

Unchanged, as asked: `CollisionSystem`, `resolveProjectileHit`, `resolveWallStun`, `interfaces.ts`.

## Tests added
- `tests/BlinkAbility.test.ts` (24): near and far cursor, direction, cooldown, refused uses, summed float dt, tolerance, bad dt.
- `tests/PlayerBlink.test.ts` (31): landing, arena clamp, refused presses (stunned, dead, cooldown, cursor on player), cooldown
  while stunned, target cleared, ring pass-over and landing (armed, arming, spent, immune), projectiles passed and landed on.
- `tests/config.test.ts`: `BLINK` values (+1).

## Build/test result
- `npm test`: PASS, 17 files, 349 tests.
- `npm run build`: PASS, 0 TypeScript errors.
- No Phaser import in `src/core`.
- Not tested: Space key and scroll behavior in a real browser. This needs the V12 play-through.

## Design issues
1. **A rare hit can be missed at the arena edge (fixed, see follow-up).** Step 5 removes projectiles before step 6 checks hits. In a long frame
   (about 45-50 ms) at more than 400 px/s, a projectile can start the frame 3.5-6 px outside the edge and be removed in that
   same frame. A player who blinks to that spot on the edge should be hit but is not. Walking is not affected this way: a
   projectile overlapping the walking player was already caught in the previous frame. The 690 px/s limit in doc 2.6 F3 does
   not cover blinks. Fix: step 6 could check the list from before removal.
2. **Stale comment (fixed, see follow-up).** `resolveProjectileHit` says `playerStart` is captured before step 1. It is now captured after the blink.
   I left the comment because the function was to stay unchanged.
3. **Cursor that is NaN or infinite.** The doc does not cover it. It is ignored with no cooldown used.
4. **Mouse never moved (solved, see follow-up).** Phaser reports the cursor at (0, 0), so a first Space press blinks toward the top-left corner.
5. **Stun ending this frame.** Input (step 1) runs before timers (step 2), so a Space press in the frame where the stun ends
   is ignored. The same goes for the frame where the cooldown ends.

## Follow-up (architect decisions on issues 1, 2 and 4)
Doc sections: 2.3 "Blink details (v9)", 2.6 F3, 3.2, 3.5 steps 5-6.

**Edge hit**
- `src/core/projectileSteps.ts`: `updateProjectiles` is replaced by `moveProjectiles` and `removeOutsideProjectiles`. The
  `resolveProjectileHit` comment is fixed; its logic is unchanged.
- `src/game/scenes/GameScene.ts`: the order is now move, check hits, remove.
- `tests/PlayerBlink.test.ts`: 8 regression tests, two per arena edge (450 px/s, dt 0.05). One shows the hit is found. The other
  runs the old order and shows the hit was missed.
- `tests/projectileSteps.test.ts` and `tests/DifficultyManager.test.ts`: changed to the new functions.

**Space before the first mouse event**
- `src/game/InputHandler.ts`: a press is dropped while `activePointer.event` is unset (replaced in follow-up 2).
- Checked in the Phaser 3.90.0 source: `Pointer.event` starts unset, and every mouse event sets it. Only `Pointer.reset()` clears it.
  Nothing in Phaser calls that except `resetPointers()`, which we never call. Pointers belong to the game-wide InputManager, and scene
  shutdown does not touch them, so a restart keeps the value. A real cursor at (0, 0) works because the position is not used.
- `moveTime` and `downTime` were not used because they miss some cases. For example, a click without a move leaves `moveTime` at 0.
- The mouse wheel and touch also set `event`, so they count as a first event. They also give a real position.
- No unit test: this code needs Phaser and a browser. It needs a manual check.

**Result:** `npm test` PASS (17 files, 357 tests). `npm run build` PASS (0 TypeScript errors).

**New design issues:** none. The doc now says that the wheel and touch count.

## Follow-up 2 (evaluator doc gap 1: the first event must be over the canvas)
Doc section: 2.3 "Blink details (v9)".

**Change:** only `src/game/InputHandler.ts`. A flag turns on at the first move, button, wheel or touch over the canvas. Space does
nothing until then. A restart keeps the flag and a page load resets it. A real cursor at (0, 0) works, because the flag does not
look at the position.

**What happens in each case**
| Case | Result |
|---|---|
| Click in the bars, then Space | Nothing happens, no cooldown used |
| Click in the bars, mouse moves onto the canvas, then Space | Blinks toward the mouse |
| Mouse used on the canvas, click in the bars, then Space | Blinks toward the last position inside the canvas |
| Restart, then Space without moving the mouse | Blinks |

**What the Phaser 3.90.0 source says** (I read it; I did not run it in a browser)
- Moves and wheel scrolls reach Phaser only from the canvas. Clicks and touches also reach it from the rest of the window
  (MouseManager.js, TouchManager.js).
- A click in the bars sends `POINTER_DOWN_OUTSIDE` and `POINTER_UP_OUTSIDE` instead of the normal events (InputPlugin.js,
  `processDownEvents` and `processUpEvents`). We do not listen to those.
- A click in the bars changes the pointer's `x/y`, but not its `worldX/worldY` (InputManager.js, `hitTest`). Blink uses
  `worldX/worldY`, so it would have used the starting value (0, 0). That was the bug.
- When the pointer is over the canvas, Phaser sets `worldX/worldY` and `pointer.camera` before it sends the event
  (`hitTestPointer`). The flag checks `pointer.camera`, so the position is real by the time the flag turns on.

**Result:** `npm test` PASS (17 files, 357 tests). `npm run build` PASS (0 TypeScript errors). There is no unit test, because this
needs Phaser and a browser. It needs a manual check.

**New design issue (touch screens only):** Phaser tracks each finger separately from the mouse. If the mouse was used on the canvas
and a finger's first touch then lands in the bars, Phaser switches to that finger, whose `worldX/worldY` is still (0, 0). Space would
blink toward the top-left corner. The doc does not cover this, so I left it.

## Follow-up 3 (older bug: right-click in the bars moved the player)
Doc section: 2.1, right mouse button row.

**Change:** only `src/game/InputHandler.ts`. A flag called `holding` turns on when a right press starts over the canvas. The player
moves only while `holding` is on and the right button is down. `holding` is static, so a restart keeps it. Blink is unchanged.

**What happens in each case**
| Case | Result |
|---|---|
| Right press in the bars, then drag onto the canvas | Never moves |
| Right press on the canvas, then drag off it | Keeps moving toward the last position on the canvas |
| Release anywhere | The hold ends |
| Release and new bars press between two frames, or during game over | Does not move |
| Release was missed, then a new right press in the bars | Does not move |
| Hold kept through a restart | Keeps following the mouse |
| Another button is pressed or released | Does not start or end a hold |

**What the Phaser 3.90.0 source says**
- Presses on the canvas send `POINTER_DOWN`. Presses outside it send `POINTER_DOWN_OUTSIDE`. Releases send `POINTER_UP` or
  `POINTER_UP_OUTSIDE` in the same way (InputPlugin.js). We listen to all four.
- These events are sent right away, not once per frame, so a release between two frames is seen.
- During game over the scene is still running, so the events still arrive (Systems.js `canInput`).
- A restart stops and starts the scene in one step, so no mouse event falls in between (SceneManager.js `processQueue`).
- Each scene shutdown removes these listeners (InputPlugin.js:3134), so a restart does not add extra ones.
- Phaser updates `buttons` on every mouse event. If it missed a release, the next mouse event ends the hold.

**Two small changes to know about**
- Holding now reads the mouse only. Touching the screen no longer interrupts a right hold.
- Pressing another button during a right hold no longer sends an extra move command right away.

**Result:** `npm test` PASS (17 files, 357 tests). `npm run build` PASS (0 TypeScript errors). I also ran 12 temporary tests with a
fake Phaser. They covered the cases in the table, except the last position after dragging off. All passed, and I deleted them because
the task was limited to `InputHandler.ts`. Not tried in a real browser.

**Design issues**
1. **Item 7:** separate Menu and Game Over scenes will stop GameScene, so it will not hear the mouse while they are open. A release
   followed by a bars press there would be missed. Item 7 must handle this.
2. **Release and new press both outside the browser window:** if Phaser sees neither, it cannot tell them from one long hold.
