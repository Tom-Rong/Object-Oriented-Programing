# 11 - Skins: Classic and Binary - Developer report

## Task
Backlog item 11 (doc v14): two skins, switched with the K key and saved.
Doc sections: 2.1 (K key), 2.8 (drawn shapes match hit shapes), 2.9, 3.2, V14, V20.
Items 9-10 are not built. `src/core` was not touched.

## Plan
- Keep a copy of the old game, to compare Classic before and after.
- Put all drawing behind `ISkin`. Move the old drawing code into `ClassicSkin` unchanged.
- Build Binary from pictures that are painted once and reused.
- `SkinManager` picks and saves the skin. K switches it in every scene.
- Unit tests, then a real browser: screenshots, switching, fps, leaks.

## Files changed
| File | Doc section |
|---|---|
| `src/game/skins/ISkin.ts` (new) | 2.9, 3.2: what a skin must supply: arena, HUD, game over screen |
| `src/game/skins/SkinManager.ts` (new) | 2.9, 3.2: active skin, switching, load, save (`dodgeArena.skin`) |
| `src/game/skins/SkinKey.ts` (new) | 2.1: the K key. One listener for the whole page. Key repeat and Ctrl/Alt/Win + K are ignored |
| `src/game/skins/SkinnedView.ts` (new) | 2.9: on a switch, removes the old drawings and builds the new ones |
| `src/game/skins/layout.ts`, `HudTexts.ts`, `GameOverPanel.ts` (new) | 2.9: positions and texts shared by both skins, and the `K: skin` hint |
| `src/game/skins/ClassicSkin.ts`, `ClassicArena.ts`, `ClassicHud.ts` (new) | 2.9: the old drawing code, moved |
| `src/game/skins/classicProjectiles.ts` | Was `src/game/projectileShapes.ts`. Moved; only the import paths changed |
| `src/game/skins/BinarySkin.ts`, `BinaryArena.ts`, `BinaryBackground.ts`, `BinaryHud.ts`, `binaryProjectiles.ts`, `binaryPlayer.ts`, `binaryRing.ts`, `binaryArt.ts`, `binaryText.ts` (new) | 2.9: the Binary look |
| `src/game/skins/ImagePool.ts` (new) | 2.9 Performance: reuses images, so nothing is created per frame |
| `src/game/Renderer.ts`, `src/game/HUD.ts`, `src/game/scenes/GameOverScene.ts` | 2.9, 3.2: draw through the active skin |
| `src/game/scenes/GameScene.ts`, `src/main.ts` | Pass the one `SkinManager` to the scenes |

To add a projectile type, add one entry in `classicProjectiles.ts` and one in `binaryProjectiles.ts`.
To add a skin, write its class and add it to the list in `main.ts`.

## How Binary looks
| Thing | Look |
|---|---|
| Background | Near-black, faint green digits drifting down (opacity at most 13%) |
| Bolt / Lance / Wave | Red `0` / orange row of `1`s with a white tip / magenta bar of mixed digits with a bright front edge |
| Player | White-green `1`. Stunned: blue `0`. Immune: dashed, see-through `1`. Dead: grey `0` |
| Ring | Arming: blinking, pale yellow, dotted. Armed: solid bright blue. Spent: dim grey |
| HUD and game over | Green monospace. The blink bar is 20 digits that turn from `0` to `1` |

After looking at the first screenshots I made the projectiles brighter, gave the Wave a better digit mix, gave the arming ring clearer digits,
made the background a little more visible, and removed the foot of small `1`s (it ran into the Lance outline).

## Tests added
`tests/SkinManager.test.ts` (17 tests): default, load, unknown values, storage that throws, save, switching round, listeners.

## Build/test result
- `npm test`: PASS, 23 files, 540 tests.
- `npm run build`: PASS, 0 TypeScript errors.
- No Phaser import in `src/core`.
- Headless Edge (dev build, temporary scripts outside the repo):

| Check | Result |
|---|---|
| Classic before and after: 9 frozen pictures (all types, ring and player states, HUD, game over, hover) | Every pixel identical (only the new `K: skin` hint and the fps text were hidden) |
| Drawn past the hit shape | Binary projectiles and player at most 0.25 px (limit 2); ring 0.27 px |
| Ring warning blink | 3 blinks, then solid, as in Classic |
| K during a run, while stunned, in the moment of death, on game over | Switches once at once. The run goes on unchanged |
| K held down, Ctrl + K | Held: one switch. Ctrl + K: ignored |
| Right hold during K; Space and P in both skins; hover on Restart after K | All work as before |
| Restart after K on game over | Clean run, skin kept |
| Reload, unknown saved value, blocked storage | Kept / Binary / Binary and K still works |
| P burst, 100 mixed projectiles | Binary 60 fps, worst frame 18 to 24 ms. Classic 60 fps |
| 50 switches; then 10 restarts with 8 switches each | Objects, listeners, textures and GPU textures unchanged |
| A second P burst | No new objects |
| Console | Only the missing `favicon.ico` (the repo has none). No game errors |

The fps check turned off game over in the script. Headless fps is not proof for a real screen, so check it by hand (V14).

**Test trouble, explained:**
- Some runs attached to old headless windows that my script had not closed, and so saw old saved data. I closed only those windows and ran again.
- Two checks failed when a normal projectile had spawned before the script turned spawning off. Clearing it first fixed them.
- One script showed 200 projectiles from one P press. This is not from the skins: the old code does it too when any other
  key and P are pressed within the same frame, because Phaser repeats the key event. It only affects the dev-only P key.
  K cannot be repeated this way.

Screenshots are in `C:\Users\tcr24\AppData\Local\Temp\claude\9793a56b194ecf1f\33b3fdb5-4ed6-4df0-a0ca-1e5ce8f6b24e\scratchpad\d11`.

## Design issues
Simplest reading used for each. All are questions for the architect.
1. **The hint on the game-over screen is dim.** It is part of the HUD behind the overlay. A bright copy there would change Classic.
2. **Digits are upside down on some projectiles.** Pictures turn with the flight direction, so on some paths the digits are upside down.
3. **The background opacity** of 4% to 13% was chosen by eye.
4. **"Alternating 1s and 0s" on the ring** is kept in all three states; only color and outline change.

## Manual check list
1. First visit: Binary. K switches to Classic and back at once. Reload keeps the choice.
2. Binary: can you tell Bolt, Lance and Wave apart at a glance while moving? Is any background digit ever mistaken for danger?
3. Binary: the ring's warning, armed and spent looks are clear, and so are the stunned and immune player.
4. Binary: the blink bar fills with `1`s over 3 s.
5. Classic looks as before, apart from the `K: skin` hint in the top right.
6. Press K on the game-over screen, then Restart: the new run uses the chosen skin.
7. Hold the right button and press K: the player keeps moving. Space and P still work.
8. Press P in Binary: fps stays near 60.
9. Make the window small: are the digits still readable?

## Follow-up (doc 2.9 Choosing: bright hint on the game-over screen)
The game-over screen now shows its own `K: skin` hint above the dark overlay at full opacity, in the same corner and in the skin's style.
The HUD hint is hidden at game over, so no second text shows through. This answers design issue 1 above.

| File | What changed |
|---|---|
| `src/game/skins/HudTexts.ts` | One shared function makes the hint; it can be hidden |
| `src/game/skins/GameOverPanel.ts` | Adds the bright hint |
| `src/game/skins/ISkin.ts`, `ClassicHud.ts`, `BinaryHud.ts` | `setHintVisible` |
| `src/game/HUD.ts`, `src/game/scenes/GameScene.ts` | Hide the HUD hint when the run ends |

**Check (headless Edge, both skins):** exactly one hint at all times. It is at 100% on game over (also after K) and at 50% in play, after a restart
and after more K presses. Console: only the missing `favicon.ico`. Screenshot: `h-all.png` in the screenshot folder above.

**Result:** `npm test` PASS (23 files, 540 tests). `npm run build` PASS.
