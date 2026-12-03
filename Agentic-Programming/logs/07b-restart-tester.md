# 07b - Restart button - Tester report

Doc: DEVELOPMENT_DOC.md v11. Uncommitted working tree on top of HEAD c9496a2.
Inputs: logs/07b-restart-developer.md, logs/07b-restart-evaluator.md (PASS).
Scope: the Restart button. The menu is still not built.

## Verdict: **PASS**

This covers everything a script can check. V12 and V14 need a human and are **not tested** (checklist below).

## Commands
| Command | Result |
|---|---|
| `npm run build` | 0 TypeScript errors; 34 modules; `dist/assets/index-ECqyHD4U.js` (1,498.97 kB, 345.76 kB gzip) |
| `npm test` | 19 files, 420 tests, all pass |
| Search for Phaser imports in `src/core` | 0 matches |
| Search for `FPS: `, `keydown-P` in the built JS | 0 matches |

## Browser check (headless Edge, script in the scratchpad, not in the repo)
The script sent real mouse and key events, except in the "same frame" row. Deaths were natural projectile hits, except in the
ring row and one dev run that used a P burst. Run three times: dev build and production build at 1280x800, and production
build in a 700x700 window (scaled canvas with bars). All checks passed in all three.

| Check | Result |
|---|---|
| Click 5 to 18 ms after the screen opens | Ignored, also later |
| Clicking nonstop while dying | 6 to 7 early presses ignored. The first press after 0.3 s restarts (317 to 350 ms after opening) |
| Still mouse already on the button | Hand cursor and highlight. The highlight goes when the mouse leaves |
| Left press 5 to 6 px outside the button, elsewhere, or in the bars (bars: 700x700 only) | No restart |
| Left press outside, dragged onto the button, released | No restart |
| Right or middle click on the button; Space, P, Enter | No restart |
| Left press near the button's corner, held 0.4 s | Restarts once |
| Two presses on the button in one frame | Restarts once |
| Space held (with key repeat) through the restart | No blink |
| Same frame as the press, before and after it: Space, P, right click (events made by the script) | No blink, no projectiles, no movement in the new run |
| Comparison: Space and P (dev) pressed later in the new run | Blink works; P gives exactly 100 projectiles |
| New run | Time 0, blink ready, no projectiles or walls, not stunned, player at the center and still |
| Death while stunned in a ring (projectiles removed until the stun, then one fast shot added) | New run is clean |
| Cursor after restart | Normal |
| Right button held through death and restart | Player follows the mouse |
| Right button released on the overlay | Player stands still in the new run |
| Right button pressed on the overlay and still held at restart | Player moves, as in 2.1 |
| High score | Always the best of all runs, saved, and kept after a reload |
| Blocked storage (simulated; dev and production): reading `localStorage` throws, or saving throws | Two restarts work; `Best` is kept between runs |
| 12 natural deaths and restarts in a row | Same number of listeners, objects and textures. Memory: 6.7 to 6.7, 6.3 to 5.9, 6.4 to 6.0 MB |
| Console | No errors, warnings or exceptions from the game |

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | Build has 0 TypeScript errors |
| V2 | PASS | 420/420 |
| V3 / F7 | PASS | No Phaser import in `src/core` |
| V4 (regression) | PASS | Suites pass |
| V5 (regression) | PASS | Suites pass; blink works after a restart |
| V6 / F4 (regression) | PASS | Suites pass |
| V7 / F5 (regression) | PASS | Suites pass; no leaks over 12 restarts |
| V8 / F3 (regression) | PASS | Suites pass |
| V9 (regression) | PASS | Suites pass |
| V10 | PASS | Unit tests, and in the browser after restarts and a reload |
| V11 / F6 (regression) | PASS | Suites pass |
| V13 (regression) | PASS | Suites pass |
| F1 | PASS | No errors in the browser, also with blocked storage |
| V12 | NOT TESTED (needs human) | The script only checked restart. The full play-through is open |
| V14 / F2 | NOT TESTED (needs human) | fps with a P burst, for this build. Headless fps does not count |

## Human checklist for item 7b (`npm run dev`)
- [ ] V12: a full play-through with walking, blinking, ring stuns, a game over and a restart.
- [ ] The button is easy to see and read, and its highlight is clear.
- [ ] The 0.3 s delay does not feel slow.
- [ ] Block site data in the real browser settings: restart still works (the script only simulated it).
- [ ] V14: press P for 100 projectiles, after a restart too, and read the fps (about 50 or more).

## Missing tests
None for the 2.3 rules in `src/core`. The button has no unit tests because it uses Phaser; the browser check covered it.
Not covered: touch, macOS Ctrl + left click, browsers other than Edge, and the dev build in a small window.

## Observations (not failures)
1. The first blocked-storage run used a browser profile with an old best score (6.6), so two checks failed. The game was right:
   `Best` stayed 6.6. All checks passed with a fresh profile.
2. The v11 defaults in section 6 still wait for the architect.

## Bug list
None.
