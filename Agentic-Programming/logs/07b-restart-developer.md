# 07b - Restart button - Developer report

## Task
Add a Restart button to the Game Over screen (doc v11).
Doc sections: 2.1, 2.2, 2.3 "Screens".

## Plan
- Add the button to GameOverScene.
- Check that each new run starts clean.
- Run tests, build and a real browser.

## Files changed
| File | Doc section |
|---|---|
| `src/game/scenes/GameOverScene.ts` | 2.3 Screens: the button, its highlight and hand cursor, the 0.3 s delay, one restart per press |
| `src/game/PointerState.ts` | 2.1: new `isLeftPress`, next to `isRightPress` |
| `src/core/config.ts` | 2.3 Screens: new `GAME_OVER` (0.3 s) |
| `src/game/scenes/GameScene.ts` | Comment only |

## Tests added
None. The only new logic is two short checks tied to Phaser, so I tested them in the browser.

## Build/test result
- `npm test`: PASS, 19 files, 420 tests.
- `npm run build`: PASS, 0 TypeScript errors.
- Headless Edge, dev build, temporary script outside the repo. Hits were forced by the script. All checks passed:

| Check | Result |
|---|---|
| Click right after dying | Ignored, also later |
| Mouse already on the button when the screen opens | Hand cursor and highlight show |
| Left click outside the button or in the bars | Nothing happens |
| Right or middle click on the button | Nothing happens |
| Space, P and Enter | Nothing happens |
| Space and P, then Restart | No blink and no projectiles in the new run |
| Double click on the button | Restarts once |
| New run | Time 0, blink ready, no walls or projectiles, player at the center and still |
| Mouse cursor after restart | Normal |
| High score | Carried over, also when saving fails |
| Right button held through a restart | Player keeps moving |
| Right button released during the overlay | Hold ends |
| 20 restarts | Same number of listeners and drawn objects |
| Console errors or warnings | None |

## What the Phaser 3.90.0 source says
- A scene's shutdown resets the mouse cursor (InputPlugin.js `shutdown`).
- Phaser normally updates hover only when the mouse moves. `setPollAlways()` makes it check every frame, so the button also
  highlights under a still mouse.

## Design issues
1. **Touch:** a finger tap on the button also restarts. The doc names only the left button.
2. **macOS:** Ctrl + left click does not restart, because the game treats it as a right click.
3. **Right press on the Game Over screen:** it starts a hold if it is still held at restart, as in 2.1.
4. **Highlight during the first 0.3 s:** the button already highlights, but a press does nothing yet.

Touch and macOS were not tried on real devices.

## Manual check list
1. Die: the Restart button is below the results and easy to read.
2. The button highlights and shows a hand cursor when the mouse is on it.
3. Clicking anywhere else, right-clicking the button, and pressing keys do nothing.
4. Click the button: a new run starts, with `Best` updated.
5. Hold the right button, die, and click Restart: the player keeps following the mouse.
6. Restart several times: the game stays smooth.
