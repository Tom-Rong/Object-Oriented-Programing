# 11 - Skins: Classic and Binary - Tester report

Doc: DEVELOPMENT_DOC.md v14. Uncommitted working tree on top of HEAD 2eb98b8.
Inputs: logs/11-skins-developer.md, logs/11-skins-evaluator.md (PASS).
Scope: the two skins, the K key and saving. Item 8 was tested before.

## Verdict: **PASS**

This covers everything a script can check. V12, V14, V18 and the looks in V20 need a human and are **not tested** (checklist below).

## Commands
| Command | Result |
|---|---|
| `npm run build` | 0 TypeScript errors; 58 modules; `dist/assets/index-Dgz5T7wB.js` (1,514.25 kB, 351.01 kB gzip) |
| `npm test` | 23 files, 540 tests, all pass (13 s) |
| Search for Phaser imports in `src/core` | 0 matches |
| Search for `FPS: `, `keydown-P` in the built JS | 0 matches |

## Browser check (headless Edge, script outside the repo)
Run once on the dev build and once on the production build, 1280x800. One result means both builds agree.

| Check | Result |
|---|---|
| First visit | Binary, nothing saved yet |
| K in play; with Shift | Switches at once and saves `classic` / `binary` |
| K held down (8 repeats) | One switch |
| K while stunned by a real ring | Switches; still stunned; position unchanged |
| K on game over | Switches; texts, time, positions and projectile count unchanged |
| Reload, and a new page | Both skins are kept |
| Bad saved values (`neon`, empty, `CLASSIC`, `toString`) | Binary; pressing K on `neon` saved a valid value |
| Blocked storage (read and write fail; `localStorage` itself fails; only write fails) | Starts in Binary. K, game over and Restart work |
| Right hold during K | The player keeps following the mouse |
| Space with K pressed in between, both skins | Blinks normally |
| `K: skin` hint, both skins | 50% in play, 100% on game over, also after K. Always exactly one |
| 8 natural deaths (4 in each skin; 2 per build and skin) and a real click on Restart | Clean runs, skin kept |
| Restart button after K on game over | Hover works; a press in the first 0.3 s is ignored |
| **Identical gameplay**: 8 seeds, 40 to 50 s each, with the same inputs. Binary, Classic, and two runs with K pressed at random (7785 presses) | Same death frame and same positions, stuns, rings and times in every frame |
| 100 switches; then 14 restarts with 6 switches each | Objects, listeners, textures and GPU textures unchanged |
| P key, dev | 100 new projectiles in both skins |
| P key and FPS text, production | P does nothing; no FPS text |
| Console | No game errors or warnings. Only the missing `favicon.ico` |

Notes:
- The identical-gameplay check called the game's own `update()` directly, with the same frame times and random numbers. It kept going after
  the first hit so that rings and stuns are covered (31 stuns).
- The burst fps check turned off game over.

| P burst fps (dev, **headless figure**) | Average | Worst frame | Worst frame with 10 K presses |
|---|---|---|---|
| Binary, 103 alive | 60 fps | 18 ms | 24 ms |
| Classic, 105 alive | 60 fps | 19 ms | 22 ms |

Thirteen seconds after another burst, 6 projectiles were left. The Binary image pool keeps its images for reuse (199 objects after about 200 projectiles at once), as designed.

I viewed 8 of the screenshots from the dev build: play, burst, stunned and game over in both skins. Nothing is missing or broken.
The browser and both servers were closed afterwards.

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | Build has 0 TypeScript errors |
| V2 | PASS | 540/540 |
| V3 / F7 | PASS | No Phaser import in `src/core` |
| V20: K, saving, storage, identical gameplay | PASS | Unit tests and both builds in the browser |
| V20: Classic looks as before | PASS | Compared by eye. The pixel comparison is the developer's; I did not repeat it |
| V20: looks and readability | NOT TESTED (needs human) | |
| V14 / F2: real screen | NOT TESTED (needs human) | Headless 60 fps is only a hint |
| V14: P and FPS text only in dev | PASS | |
| V4 (regression) | PASS | Suites pass; right hold in the browser |
| V5 (regression) | PASS | Suites pass; blink in the browser |
| V6 / F4 (regression) | PASS | Suites pass; real stun in the browser |
| V7 / F5 (regression) | PASS | Suites pass; leak checks |
| V8 / F3 (regression) | PASS | Suites pass |
| V9 (regression) | PASS | Suites pass |
| V10 (regression) | PASS | Suites pass; best score shown after restarts |
| V11 / F6 (regression) | PASS | Suites pass |
| V13 (regression) | PASS | Suites pass |
| V15, V16 / F8, V17, V19 / F9 (regression) | PASS | Suites pass |
| F1 | PASS | No errors in the browser |
| V12 | NOT TESTED (needs human) | Manual play-through |
| V18 | NOT TESTED (needs human) | Recognizable, dodgeable, fun |

## Human checklist for item 11 (`npm run dev`)
- [ ] V20: in Binary, Bolt, Lance and Wave are easy to tell apart while moving, and no background digit looks dangerous.
- [ ] V20: the ring's warning, armed and spent looks are clear. So are the stunned and immune player.
- [ ] V20: the blink bar fills with `1`s over 3 s.
- [ ] V20: the Lance's small `1`s are readable enough.
- [ ] V20: Classic looks as before.
- [ ] V20: in a small window the digits are still readable.
- [ ] V14: press P in both skins and read the fps (about 50 or more).
- [ ] V18: the projectiles are still dodgeable and fun in both skins.
- [ ] V12: full play-through: walk, blink, ring stun, K, game over, restart.

## Missing tests
None for the rules of item 11. Drawing and the K listener have no unit tests because they use Phaser and the browser; the browser check covers them.

## Observations (not failures)
1. In the Binary screenshots the Lance's `1`s look like small ticks, as the evaluator said. The Lance is still clear.
2. The background digits are hard to see in a full-size screenshot. This is safe, but the human may want to judge it.
3. The missing `favicon.ico` gives one 404 in the console, as before.

## Bug list
None.
