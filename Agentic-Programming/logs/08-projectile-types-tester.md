# 08 - Projectile types: Bolt, Lance, Wave - Tester report

Doc: DEVELOPMENT_DOC.md v13. Uncommitted working tree on top of HEAD 2eb98b8.
Inputs: logs/08-projectile-types-developer.md, logs/08-projectile-types-evaluator.md (PASS).
Scope: Bolt, Lance, Wave, `ProjectileFactory` and capsule hits. The other types in 2.8 are not built yet.

## Verdict: **PASS**

This covers everything a script can check. V12 and V18 need a human and are **not tested** (checklist below).

## Commands
| Command | Result |
|---|---|
| `npm run build` | 0 TypeScript errors; 39 modules; `dist/assets/index-BDAvQKLA.js` (1,503.45 kB, 347.32 kB gzip) |
| `npm test` | 22 files, 523 tests, all pass (25 s; the pace and path simulations take most of it) |
| Search for Phaser imports in `src/core` | 0 matches |
| Search for `FPS: `, `keydown-P` in the built JS | 0 matches |

## Browser check (headless Edge, script outside the repo)
Run once on the dev build and once on the production build, 1280x800. Spawning was the game's own.
Game over was turned off only for the 45 s and P burst rows. The player stood still in every row.

| Check | Dev | Production |
|---|---|---|
| Types among the first 3 projectiles of 8 runs | Bolt 6, Lance 10, Wave 6 | Bolt 5, Lance 7, Wave 10 |
| Natural deaths (the killer is the projectile touching the player) | Lance 5, Wave 2, Bolt 1 | Lance 4, Wave 2, Bolt 2 |
| A real click on Restart after each of the 8 deaths | All 8 runs start clean | All 8 runs start clean |
| 45 s: projectiles that entered, crossed and left | 50 (Bolt 14, Lance 18, Wave 18) | 48 (Bolt 12, Lance 15, Wave 21) |
| 45 s: stopped, removed inside, removed before entering, or alive over 11 s | 0 | 0 |
| 45 s: most alive at once | 8 | 8 |
| First projectile speeds in px/s | Bolt 180, Lance 270, Wave 216 | Same |
| Wave arrow marks (the flicker fix): frames with a number other than 7 per Wave | 0 | 0 |
| P key | 5 to 105 projectiles: 33 Lance, 37 Bolt, 35 Wave | Does nothing |
| fps for 2 s after the burst, 105 alive | **60 fps, worst frame 20 ms (headless figure)** | - |
| 14 s after the burst | 6 projectiles; scene objects unchanged at 7 | - |
| FPS counter | Shown | Not shown |
| Console | No game errors or warnings. One 404 for `favicon.ico` | Same |

A screenshot of the burst shows three clearly different drawings. The browser and both servers were closed afterwards.

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | Build has 0 TypeScript errors |
| V2 | PASS | 523/523 |
| V3 / F7 | PASS | No Phaser import in `src/core` |
| V15 | PASS | Shapes, sizes, speeds and equal chances with a fixed rng, and in the browser. Item 8 types only |
| V16 / F8 | PASS | Tests on all borders, 10 minutes of mixed play, and the browser check |
| V17 | PASS | 20000 random motions against brute force; kills while stunned or immune; natural deaths by each type |
| V19 / F9 | PASS | Speeds at least 1.0x; both limits hold in tests for 11 player places, 0-60 s and at the cap. Feel is V18 |
| V4 (regression) | PASS | Suites pass |
| V5 (regression) | PASS | Suites pass |
| V6 / F4 (regression) | PASS | Suites pass |
| V7 / F5 (regression) | PASS | Suites pass; counts stay low in the browser |
| V8 / F3 (regression) | PASS | Suites pass, also for capsules |
| V9 (regression) | PASS | Suites pass |
| V10 (regression) | PASS | Suites pass; the browser shows the best score after restarts. Reload not repeated |
| V11 / F6 (regression) | PASS | Suites pass |
| V13 (regression) | PASS | Suites pass |
| F1 | PASS | No errors in the browser |
| V14 / F2 | NOT TESTED (needs human) | Headless 60 fps is only a hint. Architect's earlier report was before these types |
| V12 | NOT TESTED (needs human) | Manual play-through |
| V18 | NOT TESTED (needs human) | Recognizable, dodgeable, fun |

## Human checklist for item 8 (`npm run dev`)
- [ ] V18: Bolt, Lance and Wave are easy to tell apart at a glance, and you can see which way they fly.
- [ ] V18: each can be dodged: sidestep the Lance, go around the Wave or blink through it.
- [ ] V18: none appears half inside the map, and it does not feel like waiting.
- [ ] V18: hits feel fair (no death from a near miss). Is the mix too hard at the start?
- [ ] V18/V14: press P and read the fps (about 50 or more).
- [ ] V12: full play-through: walk, blink, ring stun, game over, restart.

## Missing tests
None for the rules of item 8. Drawing has no unit tests because it uses Phaser.

## Observations (not failures)
1. The missing `favicon.ico` gives one 404 in the console. The developer log already lists it.

## Bug list
None.
