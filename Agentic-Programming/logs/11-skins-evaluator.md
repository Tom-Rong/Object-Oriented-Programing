# 11 - Skins: Classic and Binary - Evaluator report

Doc: DEVELOPMENT_DOC.md v14 (working tree).
Diff base: HEAD 2eb98b8, uncommitted; item 8 was already evaluated. Developer log: logs/11-skins-developer.md.

## Verdict: **PASS**

The code follows section 2.9. I read all game code and the matching Phaser 3.90 source, ran the tests and the build,
and looked at 3 of the developer's screenshots. I did not run it in a browser: fps, object counts and the
pixel comparison of Classic are the developer's measurements.

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only skins. No item 9-10 code |
| Only looks change (2.9) | PASS | Skin code only reads core objects. Frame steps 0-6 in GameScene are unchanged; `endRun` only gains `hideHint`. The Binary drift uses Phaser's loop time, only for the picture |
| Input (2.1) | PASS | K is one window listener, separate from Phaser input. Restart is an invisible zone of the same size (GameOverScene.ts:49), so a switch never rebuilds it. Phaser's hit test accepts a zone. 0.3 s rule and single restart are kept |
| K rules | PASS | Key repeat ignored; works while paused and stunned; redraws at once (SkinKey.ts:8, SkinnedView.ts:20) |
| Hint | PASS | Top right, 50% in play. At game over 100% above the overlay and the HUD one hidden, also after K |
| Saving | PASS | Key `dodgeArena.skin`, `classic` / `binary`. Missing or unknown means Binary. Read and write errors are caught (SkinManager.ts:27, 42) |
| Nothing per frame (2.9, F2) | PASS (code) | Textures are painted once per page. Images are pooled; moving, texture and crop changes reuse objects. V14 confirms the fps |
| Leaks (F5) | PASS (code) | Every view destroys all its objects. Phaser's `Text.preDestroy` frees text textures. Listeners end on SHUTDOWN; scene objects are destroyed by Phaser's display list. Pool size = most shown at once |
| SRP / ISP (3.1, 3.2) | PASS | One job per class. A new skin is a new class plus one entry in main.ts:13. Core interfaces are unchanged by this item |
| Architecture (2.7, F7, V3) | PASS | No Phaser import and no skin code in `src/core` |
| Drawn shape (2.8, max 2 px) | PASS | From the code: outer edges are Bolt 6 px, Lance 100 x 10, Wave 160 x 16, player 14 px, ring 146 to 154 px: exactly the hit shapes. Digits stay inside |
| Background | PASS | Floor 0x040906. Digit opacity at most 13% (limit 15%), no digits overlap. Green, not a projectile color |
| Projectiles | PASS | Bolt red `0`, Lance orange `1`s, Wave magenta mixed digits with a front edge on the correct side. Not player colors |
| Player and ring states | PASS | Normal, stunned, immune and dead differ; so do arming, armed and spent. Dead is checked first. Warning blink (0.06 s) and fade are shared by both skins |
| HUD / Game over | PASS | Monospace green, same texts and positions, 50% for texts and bar, 20 digits turn from `0` to `1`, styled button |
| Classic unchanged | PASS | Ring, player, HUD bar and overlay code equal HEAD apart from the move and the hint. Projectile drawing is item 8's, with its flicker fix |
| F1-F4, F6, F8 | PASS | Core is unchanged since item 8; no new way to crash found (see Observation 3) |
| Pace (2.8, F9, V19) | PASS | No file in `src/core` is newer than logs/08-projectile-types-evaluator.md. No spawning code in `src/game` changed, so those numbers stand (longest empty 0.70 s, slowest entry 0.15 s). The pace unit tests pass again. Not re-simulated |
| Tests and build | PASS | 23 files, 540 tests. `npx tsc --noEmit` and the Vite build (to a scratch folder): OK |
| Tests cover the rules (V20) | PASS | 9 deliberate bugs in a scratch copy of SkinManager, all 9 caught |

## Pace numbers (from the item 8 report, still valid)
| Type | Speed, start / cap | Crossing 1280 px at start speed |
|---|---|---|
| Bolt | 180 / 450 px/s | 7.1 s |
| Lance | 270 / 675 px/s | 4.7 s |
| Wave | 216 / 540 px/s | 5.9 s |

## FAIL items
None.

## Observations (not failures)
1. **The Lance's `1`s are hard to read as `1`s.** Without their foot (binaryArt.ts:10, 43) and at 7 px they look like small ticks
   in the zoomed screenshot. The Lance itself is clear. For the human to judge (V20).
2. The Binary background uses three 2560 x 1600 textures (binaryArt.ts:8, 19). Phaser also keeps a copy of each canvas
   (CanvasTexture.js:118), so roughly 16 MB x 3 copies x 3 layers = 150 MB if all stay in memory. It does not grow. Painting the
   background at game size would cut it to a quarter.
3. `roundRect` (binaryArt.ts:56) is missing in older browsers (before Chrome 99, Firefox 112, Safari 16). There Binary, the default,
   would fail to start. The doc names no browsers.
4. A future projectile type without an entry would be invisible but deadly (binaryProjectiles.ts:54, classicProjectiles.ts:34).
   Items 9-10 must add entries in both.
5. BrowserStorage.ts:5 says ScoreManager catches the errors; SkinManager now does too.
6. The K listener and the views have no automated test; only SkinManager does, which is what V20 asks for.

## Doc gaps
1. 3.2 and the 3.3 diagram do not list the new helpers (`SkinnedView`, `SkinKey`, `ImagePool`, the view interfaces and
   `HudTexts` / `GameOverPanel`); 3.3 has no skin classes or `SkinManager` signatures.
2. Ctrl, Alt or Win + K: 2.1 does not say. The code ignores them; Shift + K switches.
3. 2.9 does not say if digits may be upside down. Lance and Wave pictures turn with the flight.
4. 2.9 does not say if the background drift continues at game over. It stops (GameScene is paused), and jumps once when K is pressed there.
5. Supported browsers are not defined (Observation 3).
