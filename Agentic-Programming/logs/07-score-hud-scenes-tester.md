# 07 - Score, HUD, Game Over - Tester report

Doc: DEVELOPMENT_DOC.md v10. Uncommitted working tree on top of HEAD c762a5c.
Inputs: logs/07-score-hud-scenes-developer.md, logs/07-score-hud-scenes-evaluator.md (PASS).
Scope: score, HUD and game over. Restart and the menu are deferred (doc section 6).

## Verdict: **PASS**

This covers everything a script can check. V12 and V14 need a human and are **not tested** (checklist below).

## Commands
| Command | Result |
|---|---|
| `npm run build` | 0 TypeScript errors; 34 modules; `dist/assets/index-CfeKm2JX.js` (1,498.25 kB, 345.51 kB gzip) |
| `npm test` | 19 files, 420 tests, all pass |
| Search for Phaser imports in `src/core` | 0 matches |
| Search for `FPS: `, `keydown-P` in the built JS | 0 matches |

## Browser check (headless Edge, scripts in the scratchpad, not in the repo)
Real mouse and key events were sent to the dev build and the production build. In the hits below the player stood still until a normal
projectile hit, or was hit by a P burst.

| Check | Result |
|---|---|
| Page load | The game starts at once, with no menu |
| HUD position | `Time` and blink indicator centered at x = 640, at the bottom. `Best` ends 16 px from the bottom-right corner. FPS bottom-left (dev) |
| HUD look | Text is 50% opaque and above the entities (bar opacity: code only) |
| HUD values | 168 frames checked against the rounding rules: 0 wrong |
| Cooldown | `3.0` down to `0.1`, every tenth shown, then `Blink ready`. The bar fills |
| `Best` during a run | Did not change until the hit |
| Space before the first mouse event | No blink, as the doc says |
| Hit | Game paused, still visible and dimmed. Overlay shows `Game over`, `Time 3.1`, `Best 3.1`, `New high score!`. HUD and overlay match |
| Saved high score | `3.162149999988078` (full precision), kept after a reload (`Best 3.1`) |
| Lower score (stored 999.5) | Not saved, no `New high score!`, `Best 999.5` |
| Stored `abc` | `Best 0.0`; the next run replaced it (`4.024...`) |
| Stored `-5`, `Infinity`, empty | `Best 0.0` |
| Blocked storage (simulated: reading `localStorage` throws) | Game runs and reaches game over with `Best 4.6` and `New high score!` |
| Left click, right click, Space, P, Enter on game over | Nothing changes |
| Right button held at the hit, released on the overlay | Hold ends |
| P in dev / in production | 100 projectiles / nothing |
| Production build | No FPS text; hit saves the high score; clicks do nothing; reload starts a new run |
| Console | No errors or warnings from the game. Only a 404 for `favicon.ico` (the page has no icon) |

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | Build has 0 TypeScript errors |
| V2 | PASS | 420/420. `ScoreManager` has 34 tests, `format` has 29 |
| V3 / F7 | PASS | No Phaser import in `src/core` |
| V4 (regression) | PASS | Suites pass |
| V5 (regression) | PASS | Suites pass; blink and cooldown also work in the browser |
| V6 / F4 (regression) | PASS | Suites pass |
| V7 / F5 (regression) | PASS | Suites pass |
| V8 / F3 (regression) | PASS | Suites pass |
| V9 (regression) | PASS | Suites pass; includes difficulty driven by `ScoreManager.time` |
| V10 | PASS | Unit test on one mock storage, and in the browser after a reload (dev and production) |
| V11 / F6 (regression) | PASS | Suites pass |
| V13 (regression) | PASS | Suites pass |
| F1 | PASS | No errors in the browser, also with blocked storage |
| V12 | NOT TESTED (needs human) | Restart part does not apply for now |
| V14 / F2 | NOT TESTED (needs human) | fps with a P burst, for this build. Headless fps does not count |

## Human checklist for item 7 (`npm run dev`)
- [ ] V12: a full play-through with walking, blinking, ring stuns and a game over.
- [ ] The time, best score and bar are readable during play, and projectiles under them stay visible.
- [ ] The overlay is easy to read when entities are behind its text.
- [ ] Reload after a hit: `Best` is kept.
- [ ] Block site data in the real browser settings: the game still runs (the script only simulated it).
- [ ] V14: press P for 100 projectiles and read the fps (about 50 or more).

## Missing tests
None for the rules in 2.3 that can be tested in `src/core`. The evaluator's gap (`formatCooldown` tolerance) now has a test.
The HUD and scenes have no unit tests because they use Phaser. The browser check covered them.
Not covered: restart (deferred) and a real browser storage block.

## Observations (not failures)
1. The page asks for a missing `favicon.ico`, so the console shows one 404 line. No game code causes it.
2. Behind the overlay the HUD is very faint (50% text under the dimming). The overlay repeats both values.
3. The v10 defaults in section 6 still wait for the architect.

## Bug list
None.
