# 02 - Movement - Tester report

**Overall verdict: PASS** (all applicable criteria pass; V12 needs the human)

Tested against DEVELOPMENT_DOC.md v2, backlog item 5.2 (`Entity`, interfaces, `MovementController`,
`Player`, right-click movement). Read: doc 2.1, 2.3, 2.4, 2.6, 2.7, 4.3; logs/02-movement-developer.md;
logs/02-movement-evaluator.md (PASS). No source, test or doc files were edited.

## Commands and results

| Command | Result |
|---|---|
| `npm install` | Skipped, `node_modules` already present |
| `npm run build` (`tsc --noEmit && vite build`) | PASS. tsc: 0 errors (re-run separately, `npx tsc --noEmit` exit 0). vite v6.3.5: 15 modules transformed, `dist/index.html` 0.49 kB, `dist/assets/index-DycThc86.js` 1,485.46 kB (gzip 341.36 kB), built in 4.90 s. The tsconfig includes `src`, `tests` and `vite.config.ts`, so test files are type-checked too |
| `npm test` (`vitest run`, v3.2.4) | PASS. Test Files 4 passed (4); Tests 29 passed (29). Entity 3, MovementController 7, config 1, Player 18 |
| `grep -rniE "from ['\"]phaser\|require\(['\"]phaser\|import ['\"]phaser" src/core` | No matches (exit 1) |
| `npx vite preview --port 4789` + headless Chrome `--dump-dom` | HTTP 200. DOM contains `<canvas width="960" height="640">` inside `#game`. Console shows only the Phaser v3.90.0 (WebGL) banner; 0 matches for `Uncaught`/`TypeError`/`ReferenceError`. Server stopped afterwards |
| Scratch probe script (vite-node, in the session scratchpad, not in the repo) | Edge-case checks listed under V4/V11 below |

## Criteria

| ID | Criterion | Result | Evidence |
|---|---|---|---|
| V1 | Build, zero TS errors | **PASS** | See above |
| V2 | Tests pass, every `src/core` class has tests | **PASS** | 29/29. Classes: `Entity` -> tests/Entity.test.ts, `MovementController` -> tests/MovementController.test.ts, `Player` -> tests/Player.test.ts. `config.ts` (constants, has config.test.ts) and `interfaces.ts` (types only) are not classes |
| V3 | No `phaser` import in `src/core` | **PASS** | grep finds none; only a comment in config.ts:1 mentions Phaser |
| V4 | 200 px/s, stops within 2 px | **PASS** | tests/Player.test.ts:33-39 (1 s -> 200 px, x=680), :41-47 (diagonal 3-4-5, straight line), :49-58 (arrives within 2 px after 1.05 s, target cleared, then stationary), :60-65 (not arrived after 0.9 s), :87-92 (dt=5 no overshoot); tests/MovementController.test.ts:6-9 (defaults 200 / 2), :21-25 (2 px boundary: 2 -> arrived, 2.01 -> not). Doc values are used literally. Probe: 200 px target is reached in exactly 1.00 s at 60 fps; a target 1.5 px away is not moved to and is cleared; 2.5 px away is reached |
| V5 | Dash | N/A | Backlog 6 |
| V6 | Stun | N/A | Backlog 3 |
| V7 | Projectile / wall cleanup | N/A | Backlogs 3, 4 |
| V8 | No tunneling | N/A | Backlog 4 |
| V9 | Difficulty | N/A | Backlog 5 |
| V10 | High score | N/A | Backlog 7 |
| V11 | Player stays inside arena (F6) | **PASS** | tests/Player.test.ts:103-118 (6 off-arena targets, whole circle in [14,946]x[14,626] checked every frame for 600 frames), :120-123 (off-arena start clamped), :125-134 (2000-frame seeded fuzz, random targets and dt up to 0.1 s). Probe: target (5, 630) inside the canvas but within the radius is clamped to (14, 626) and reached; target x=Infinity is clamped to 946 |
| V12 | Manual play-through | **Needs human** | Checklist below |
| V13 | Wall spawning | N/A | Backlog 3 |
| F1 | No crash on load | **PASS (automated, partial)** | Headless Chrome loaded the production build, created the 960x640 canvas, no uncaught errors. Real input behaviour is left to V12 |

### Missing-test check (doc 2.3 rules in scope)
Arena 960x640 (config.test.ts), radius 14, start (480, 320), speed 200, straight line, 2 px stop,
arena clamp: all have tests. No rule in scope is untested.

### Edge cases the tests do not cover (non-blocking)
1. **Non-finite input.** Probe: `update(NaN)` or `setTarget({x: NaN, ...})` makes `position` `{NaN, NaN}`. The clamp does not recover from NaN (Player.ts:57-63), so F6 would be broken silently. Phaser gives finite deltas and pointer coordinates, so the risk is low. Same as Evaluator N3.
2. **Edge target that is inside the canvas but within 14 px of a wall** (e.g. (5, 630)). It works (probe), but the only tests use far-outside targets. A test asserting `getTarget()` equals the clamped value would pin down the behaviour the Developer chose (doc gap G1).
3. **Arrival exactly at 2 px through `Player`.** Only tested on `MovementController.hasArrived`, not end-to-end on `Player`.
4. **Input layer (`InputHandler`) is untested.** That is expected: it is in `src/game` and depends on Phaser, so it is covered by V12.

## V12 checklist for the human (`npm run dev`, open the page)
1. On load: dark 960x640 arena, blue circle with a white outline at the center. No console errors (F12).
2. Right-click somewhere: the player moves in a straight line at a steady speed (about 200 px/s, so crossing the full 960 px width takes about 4.7 s) and stops on the spot. A small green target ring shows while it moves and disappears when it arrives.
3. Right-click again while it is moving: it changes direction right away (on the next frame), with no lag.
4. Hold the right button and drag around: the player keeps following the cursor.
5. Right-click on the arena edges and corners: the player stops with the whole circle inside the arena, never half off.
6. Right-click outside the canvas (on the page background), then right-hold inside and drag the cursor out of the canvas: the player must not leave the arena and nothing should break.
7. No browser context menu appears when right-clicking on the canvas. (A context menu outside the canvas is fine.)
8. Left click and middle click do nothing.
9. Right-click very close to the player (within about 2 px): no jitter.
10. Switch to another tab for a few seconds while the player is moving, then come back: no jump past the target, no freeze.
11. Resize the browser window: clicks still map to the correct spot.

## Bug list
None. (Non-blocking: see edge case 1, non-finite input guard, for a later item.)
