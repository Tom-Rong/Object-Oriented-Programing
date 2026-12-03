# 06 - Blink (teleport) - Tester report

Doc: DEVELOPMENT_DOC.md v9. Uncommitted working tree on top of HEAD 823d5dd.
Inputs: logs/06-blink-developer.md, logs/06-blink-evaluator.md (PASS).

## Verdict: **PASS**

This covers everything a script can check. V12 and V14 need a human and are **not tested** (checklist below).

## Commands
| Command | Result |
|---|---|
| `npm run build` | Exit OK. 0 TypeScript errors; 28 modules; `dist/assets/index-ipLq1kF2.js` (1,494.96 kB, 344.39 kB gzip) |
| `npm test` | 17 files, 357 tests, all pass (1.55 s) |
| Search for Phaser imports in `src/core` | 0 matches |
| Search for `FPS: `, `keydown-P`, `DebugTools` in the built JS | 0 matches |

## Probe (scratchpad, not in repo)
The real `GameScene`, `InputHandler` and core classes were run with a small fake Phaser. The results were compared with separately
written checks of the doc rules. Each run: 3 seeds x 400 s, frames of 4-64 ms plus 5% long frames (capped at 50 ms).
Space was pressed through the real key handler. Hits were compared with a brute-force check (400 sub-steps per frame).
After a hit the player was revived, or the scene was restarted.

- **Run A (normal play):** random Space presses, with the real 3 s cooldown.
- **Run B (stress):** the cooldown was reset often, the player was placed near edges and rings, and difficulty was at its maximum
  (450 px/s).

| Check | Run A | Run B |
|---|---|---|
| Frames | 36,132 | 36,033 |
| Blinks done | 447 | 8,474 |
| Blinks shorter than 150 px / clamped at the arena edge | 34 / 0 | 1,544 / 1,990 |
| Wrong landing spot, or a move faster than 320 px/s without a blink | 0 | 0 |
| Wrong cooldown value | 0 | 0 |
| Shortest time between two blinks | 3.00005 s | not applicable (cooldown reset) |
| Presses refused: stunned / on cooldown | 564 / 17,136 | 413 / 2,035 |
| Move target left after a blink | 0 | 0 |
| Player outside the arena | 0 | 0 |
| Ring stuns (caused by a blink landing) | 39 (1) | 46 (32) |
| Blinks over an armed ring without a stun | 6 | 83 |
| Wrong ring results / stuns during immunity | 0 / 0 | 0 / 0 |
| Hits: game vs brute force | 1030 / 1030 | 681 / 681 |
| Hits in the frame of a blink | 8 | 161 |
| Missed hits / false hits | 0 / 0 | 0 / 0 |
| Projectiles kept outside the limit | 0 | 0 |
| Scene restarts (blink ready, one Space listener, game-over press dropped) | 131, all OK | 120, all OK |

Input checks (all as the doc says):
- Space before the first pointer event does nothing, and the press is not saved for later.
- Key repeat is ignored. A press on cooldown is not saved for later.
- With the right button held, the blink lands first and walking starts on the next frame.
- After a restart, a real cursor at (0, 0) works, and the blink is ready. Space is captured, so the page should not scroll.

The first run B showed 3 mismatches. They were a probe mistake: the cursor was exactly on the player, and the game correctly ignored the press.
The table shows run B after fixing the probe.

## Criteria
| ID | Result | Notes |
|---|---|---|
| V1 | PASS | Build has 0 TypeScript errors |
| V2 | PASS | 357/357. `BlinkAbility` has 24 tests; `PlayerBlink.test.ts` has 39 |
| V3 / F7 | PASS | No Phaser import in `src/core` |
| V4 (regression) | PASS | Suites pass; walking speed is right in the probe |
| V5 | PASS | Tests and both probe runs agree with every 2.3 blink rule |
| V6 / F4 (regression) | PASS | Suites pass; 0 stuns during immunity in the probe |
| V7 / F5 (regression) | PASS | Suites pass; nothing kept past the limit |
| V8 / F3 | PASS | 0 missed hits out of 1,711, also in the frame of a blink; checked before removal |
| V9 (regression) | PASS | Suites pass |
| V10 | N/A | Item 7 |
| V11 / F6 | PASS | 0 frames outside the arena, with 1,990 clamped blinks |
| V13 (regression) | PASS | Suites pass; ring results match the separate check |
| F1 | PASS (partly) | No errors in the probe. A real browser was not run |
| V12 | NOT TESTED (needs human) | See checklist |
| V14 / F2 | NOT TESTED (needs human) | fps with a P burst, for this build |

## Human checklist for item 6 (`npm run dev`)
- [ ] Space with the cursor close: you land on the cursor. With it far: you move 150 px toward it.
- [ ] A second press within 3 s does nothing. After 3 s it works. Holding Space gives only one blink.
- [ ] The page does not scroll when you press Space.
- [ ] Walking stops after a blink, unless the right button is held.
- [ ] Blinking at an edge or corner keeps the whole player inside.
- [ ] Blinking over a ring is safe. Landing on an armed ring stuns. From the exact center, a full blink stuns.
- [ ] Space while stunned does nothing.
- [ ] Blinking past a projectile is safe. Landing on one ends the run.
- [ ] Space on the game-over screen does nothing. After a restart the blink is ready and Space gives one blink.
- [ ] Reload the page and press Space before touching the mouse: nothing happens.
- [ ] Known gap: reload, make the first click in the bars beside the canvas, then press Space. Note what happens.
- [ ] V14: press P for 100 projectiles and read the fps (about 50 or more), also while blinking.

## Missing tests
None for the rules in 2.3 that can be tested in `src/core`. The input rules (first pointer event, key repeat, drop during game over)
have no unit tests because they use Phaser. The probe checked them with a fake Phaser.

## Known open gap (not a failure)
Evaluator gap 1: if the first click after loading is in the bars outside the canvas, the game thinks the cursor is at (0, 0).
Space then blinks toward the top-left corner. It is waiting for the architect's decision. It was not run here, because it needs a real browser.

## Bug list
None.
