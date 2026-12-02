# 02b - Movement v3 update - Tester report

**Overall verdict: PASS** (every criterion that applies passes; V12 needs the human)

Tested against DEVELOPMENT_DOC.md v3: the v3 row, 2.2, 2.3, 2.4, 2.6 and 4.3. I also read
logs/02b-movement-v3-developer.md (including its "Size cap" section), logs/02b-movement-v3-evaluator.md
(PASS) and the earlier logs/02-movement-tester.md. I did not edit any source, test or doc file.
Throwaway files (browser profiles, DOM dumps, logs) are in the session scratchpad, not the repo.

## Commands and results

| Command | Result |
|---|---|
| `npm install` | Skipped because `node_modules` is already present |
| `npm run build` (`tsc --noEmit && vite build`) | PASS. tsc reported 0 errors. vite v6.3.5 transformed 15 modules and wrote `dist/index.html` (0.57 kB) and `dist/assets/index-D8Zx51qT.js` (1,485.58 kB, gzip 341.41 kB). Built in 4.48 s |
| `npm test` (`vitest run`, v3.2.4) | PASS. 4 of 4 test files passed and 38 of 38 tests passed: Entity 3, config 3, MovementController 7, Player 25 |
| `grep -rni "from ['\"]phaser" src/core` | No matches (exit 1) |
| `npx vite preview --port 4789 --strictPort` | Returned HTTP 200. I stopped the server afterwards (taskkill), confirmed port 4789 no longer listens, and confirmed no headless Chrome processes were left |
| Headless Chrome `--headless=new --dump-dom --virtual-time-budget=4000 --window-size=800,600` (timeout 15 s) | Exit 0, run once |
| Same command with `--window-size=1920,1080` | Exit 0, run once |

I did not take any timing or animation measurements.

## Criteria

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| V1 | Build, zero TS errors | **PASS** | See the table above |
| V2 | Tests pass, every `src/core` class has tests | **PASS** | 38 of 38 pass. `Entity`, `MovementController` and `Player` each have a test file. `config.ts` has config.test.ts. `interfaces.ts` holds only types |
| V3 | No `phaser` import in `src/core` | **PASS** | grep finds no import. The only mention is the comment at config.ts:1 |
| V4 | 320 px/s, stops within 2 px | **PASS** | Literal v3 values are asserted at config.test.ts:12 (`PLAYER.speed` toBe 320) and MovementController.test.ts:9 (default `speed` toBe 320). Player.test.ts:39-45 checks +320 px after 1 s as a literal. Player.test.ts:47-53 covers the diagonal. Player.test.ts:55-65 checks arrival within 2 px, that the target is cleared, and that the player then stays still. Player.test.ts:67-72 checks the player has not arrived early. Player.test.ts:75-85 checks a full 1280-px crossing in (1280-28)/320 s. Player.test.ts:108-113 checks no overshoot with a large dt. All pass |
| V5 | Dash | N/A | Backlog item 6 |
| V6 | Stun | N/A | Backlog item 3 |
| V7 | Projectile and wall cleanup | N/A | Backlog items 3 and 4 |
| V8 | No tunneling | N/A | Backlog item 4 |
| V9 | Difficulty | N/A | Backlog item 5 |
| V10 | High score | N/A | Backlog item 7 |
| V11 | Player stays inside the 1280x800 arena (F6) | **PASS** | config.test.ts:5-7 asserts 1280 and 800 as literals. In Player.test.ts, 8 off-arena targets (relative to `ARENA`) are checked every frame for 600 frames to stay within [14, 1266] x [14, 786]. Player.test.ts:143-154 checks that all four corners are reachable and clamped to r. Player.test.ts:156-159 clamps an off-arena start. Player.test.ts:161-172 runs a 2000-frame seeded fuzz scaled to the arena. All pass |
| V12 | Manual play-through | **Needs human** | See the checklist below |
| V13 | Wall spawning | N/A | Backlog item 3 |
| F1 | No crash on load | **PASS (automated, load only)** | Both window sizes loaded the production build. The only console output was the Phaser v3.90.0 (WebGL) banner, with no `Uncaught` or page errors. The Chrome extension-registry `ERROR` lines in stderr come from the browser itself, not the page |

### Static check of src/main.ts and index.html (2.2, 2.3)
- `scale.mode: Phaser.Scale.FIT`: present (main.ts:14).
- `scale.autoCenter: Phaser.Scale.CENTER_BOTH`: present (main.ts:15).
- `scale.max: { width: ARENA.width, height: ARENA.height }`: present (main.ts:16). It reads from `ARENA` and uses no literals.
- The game `width` and `height` come from `ARENA` (main.ts:8-9).
- In index.html, `#game` is `100vw x 100vh`, and html and body have `margin: 0; height: 100%; overflow: hidden`.

### Browser scaling check (canvas internal size vs displayed CSS size)
| Window | Canvas attributes | CSS size | Margins (centering) | Verdict |
|---|---|---|---|---|
| 800x600 | `width="1280" height="800"` | 774 x 483.75 | left 0, top 8 | Scaled down, aspect ratio 1.6 kept, centered vertically. The headless viewport is smaller than the window frame (about 774 x 500), so the canvas fills that width |
| 1920x1080 | `width="1280" height="800"` | 1280 x 800 | left 307, top 90 | Not upscaled. Held at the 1280x800 cap and centered in a viewport of about 1894 x 980 |

The internal game resolution stays 1280x800 in both cases, so world coordinates do not change.

### Missing-test check (doc 2.3 and 2.4 rules in scope)
Each of these values has a passing test with a literal assertion: arena 1280x800, radius 14, speed 320, stop distance 2 px, start (640, 400) at the arena center, the straight-line path, and clamping to the arena. The scale rule (FIT, centered, max 1280x800) lives in `src/main.ts` (Phaser, outside core), so no unit test can cover it. The static check and the browser check above cover it instead. **No missing tests.**

## Bug list
None.

## Notes
- I could not check pointer mapping on a scaled canvas (right-click on a shrunken canvas) without input or timing automation, so it is left for V12.
- Carried over from the evaluator report: N4 (no NaN guard or dt cap) is still open. It is not a v3 regression.

## V12 checklist for the human (focused on the v3 changes)
1. **Speed feel:** run `npm run dev` and right-click across the arena. Movement should feel clearly faster than before (320 px/s, about 4 s to cross the full width), straight, and should stop cleanly at the target with no jitter.
2. **Bigger map:** the arena is 1280x800. The player starts at its exact center and can reach all four edges and corners without leaving the border.
3. **Small window:** shrink the browser window, for example to about 800x600. The whole arena should stay visible and shrink with the same aspect ratio, with no scrollbars and no cropping.
4. **Large window:** maximize the window on a screen larger than 1280x800. The canvas should stay at 1280x800 (not blurry or upscaled) and stay centered, with the dark background around it.
5. **Click accuracy while scaled:** with the window small, right-click near each of the four corners and the center. The target marker should appear right under the cursor, and the player should go there (clamped by its radius at the corners).
6. **Resize while playing:** resize the window during movement. Expect no errors in the DevTools console and no jump in the player's position.
