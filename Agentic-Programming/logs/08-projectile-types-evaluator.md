# 08 - Projectile types: Bolt, Lance, Wave - Evaluator report

Doc: DEVELOPMENT_DOC.md v13 (working tree).
Diff base: HEAD 2eb98b8 (uncommitted working tree). Developer log: logs/08-projectile-types-developer.md.

## Verdict: **PASS**

The code follows every v13 rule for item 8, and no pace limit is broken. There is one visible drawing bug to fix
(Observation 1) and some outdated doc lines (Doc gaps).

I read the code, ran the tests and the build in a scratch copy, and ran my own simulations (not the developer's).
I did not run it in a browser.

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only Bolt, Lance and Wave. No Crescent, Seeker star, Splitter or Shard, and no code for them |
| SRP (3.2) | PASS | Lance and Wave hold only their shape. The factory picks and creates. The Spawner keeps timing, border point and aim. No switch on projectile type: the only switch is on the shape kind (CollisionSystem.ts:92). Drawing uses a lookup table (projectileShapes.ts:26) |
| ISP (3.1) | PASS | Only the `capsule` bounds from the doc was added. Lance and Wave get their interfaces from `Projectile` |
| Signatures (3.3) | PASS | `pick`, `create`, `reach` and `Spawner` match. The helpers not in the diagram are listed in Doc gap 4 |
| Sizes and speeds (2.8) | PASS | config.ts:47-49: Bolt r 6, 1.0x. Lance 100 x 10, 1.5x. Wave 160 x 16, 1.2x. Full sizes, rounded ends included |
| Picking a type (2.8, V15) | PASS | One `rng` value for the type, then one for the border point (Spawner.ts:50-51). Equal chances from the first spawn |
| Start position (2.8) | PASS | 600000 spawns, half with the player near the border point. Gap to the side: 0 to 0.0000002 px (limit 0.01). Aim error below 1e-12 px. Always 30 steps (bounded) |
| Pace (2.8, F9, V19) | PASS | See the pace table |
| Path (2.8, F8, V16) | PASS | Constant speed, straight. In 153120 simulated spawns none was removed while inside or before entering |
| Removal (F5) | PASS | Uses `reach`. Most alive at once: 10 in the first 60 s, 14 at the cap |
| Hits (F3, V17) | PASS | Swept capsule against my own brute force, 60000 random motions: 5352 hits, 0 missed, 0 false. Also covers no movement, fast movement and a capsule with zero length. Frame order unchanged; stun is not checked, so every type always kills |
| Drawn shape (max 2 px past) | PASS | Measured: Bolt 0.50 px, Lance 0.50 px, Wave 1.31 px |
| F2 | PASS (code) | One shared Graphics, no new objects per frame. Not measured here; the developer reports 60 fps with about 100 mixed. V18 confirms it |
| F1, F4, F6, regressions | PASS | Bolt hits, movement, blink, ring, score and restart are unchanged. GameScene: only the factory was added |
| 2.7 / F7 / V3 | PASS | No Phaser import in `src/core`, no clock, no `Math.random` |
| Tests run | PASS | 22 files, 523 tests. `npm run build`: OK, 0 TypeScript errors |
| Tests cover the rules | PASS | 16 deliberate bugs in a scratch copy, all 16 caught: 5 in the capsule check, 4 in the shapes, 2 in the factory, 5 in start position, aim, speed and rng order |

## Pace table
Own simulation: 60 runs of 60 s per row, mixing 20 fps, 60 fps and uneven frames. "Empty" = nothing overlaps the arena,
after the first arrival. Entry time is counted from the start of the frame that spawns it.

| Player | Difficulty | Longest empty (limit 2.0 s) | Slowest entry (limit 1.0 s) | Late entries |
|---|---|---|---|---|
| Center, still | 0-60 s | 0.00 s | 0.15 s | 0 of 4740 |
| Center, still | cap | 0.00 s | 0.10 s | 0 of 14400 |
| Walking around | 0-60 s | 0.00 s | 0.14 s | 0 of 4740 |
| Walking around | cap | 0.00 s | 0.10 s | 0 of 14400 |
| Left edge, still | 0-60 s | 0.00 s | 0.10 s | 0 of 4740 |
| Left edge, still | cap | 0.00 s | 0.07 s | 0 of 14400 |
| Top edge, still | 0-60 s | 0.00 s | 0.15 s | 0 of 4740 |
| Top edge, still | cap | 0.00 s | 0.10 s | 0 of 14400 |
| (50, 50), still | 0-60 s | 0.10 s | 0.15 s | 0 of 4740 |
| (50, 50), still | cap | 0.00 s | 0.10 s | 0 of 14400 |
| Top-left corner, still | 0-60 s | 0.48 s | 0.15 s | 0 of 4740 |
| Top-left corner, still | cap | 0.03 s | 0.10 s | 0 of 14400 |
| Bottom-right corner, still | 0-60 s | 0.70 s | 0.12 s | 0 of 4740 |
| Bottom-right corner, still | cap | 0.05 s | 0.10 s | 0 of 14400 |
| Moving inside a corner | 0-60 s | 0.15 s | 0.15 s | 0 of 4740 |
| Moving inside a corner | cap | 0.00 s | 0.10 s | 0 of 14400 |

The first projectile is in the arena at 1.05 s at the latest (0-60 s runs).

| Type | Speed, start / cap | Time in the arena, start (average, min-max) | Time in the arena, cap (average, min-max) |
|---|---|---|---|
| Bolt | 180 / 450 px/s | 6.6 s (4.5-8.4) | 2.6 s (1.8-3.4) |
| Lance | 270 / 675 px/s | 4.6 s (3.3-5.8) | 1.9 s (1.3-2.3) |
| Wave | 216 / 540 px/s | 5.7 s (3.8-7.1) | 2.3 s (1.5-2.8) |

Time in the arena = first touch to last touch, aimed at the center. Crossing the full width (1280 px) at the start speed:
Bolt 7.1 s, Lance 4.7 s, Wave 5.9 s. The Bolt is now the slowest.

## FAIL items
None.

## Observations (not failures)
1. **Bug to fix: the Wave's arrow marks flicker.** projectileShapes.ts:95 uses `Math.floor(length / CREST_GAP)`. The length is
   exactly 144 = 6 x 24, but rounding errors sometimes make it 143.999..., which gives one mark less and shifts the rest 12 px.
   In my run, 38% of frames had the missing mark, and 210 of 300 Waves switched back and forth while flying.
   Only the look is affected. `Math.round` fixes it. I know of no doc rule it breaks, but 2.5 and 2.8 ask for readable shapes.
2. projectileShapes.ts:23 says "at most 1 px past". The Wave's marks reach 1.31 px. The doc limit is 2 px.
3. projectileShapes.ts:33: a future type without a drawing would be invisible but still deadly. Items 9-10 must add an entry.
4. The factory repeats each type's `reach` (ProjectileFactory.ts:18-21). A test checks that it matches the class.
5. The comment on `CollisionSystem` (CollisionSystem.ts:15) does not mention the capsule.

## Doc gaps
1. **Old "planned" labels**: the 2.8 title, the text in 3.1, and the 3.2 rows for Lance, Wave and `ProjectileFactory`.
2. **F3** still gives only Bolt numbers (6 + 14 = 20 px, 450 px/s, 22.5 px per frame). A Lance reaches 675 px/s, 33.75 px per frame.
   The same goes for "Projectile shape / radius" and the 450 px/s in "Difficulty details" in 2.3.
3. **CollisionSystem** in 3.2 and 3.3 does not list the swept capsule check.
4. **Not in the class list**: `ProjectileType` (used by the 3.3 factory line but not described), `extentAlong`,
   `projectiles/capsule.ts`, `projectileShapes.ts`.
5. **Spawner** in 3.2 "computes the aim velocity". Now it finds the start position and aim direction, and the factory applies the speed.
6. **Corners**: 2.8 does not say which side a corner point belongs to. The code uses the side that starts there.
7. **Pace**: 2.8 says "at normal difficulty", V19 adds "and at the cap". It also does not say where the player is.
   I tested both difficulties and several places.
8. **4.1** lists V15-V17 as the automated checks and leaves out V19. **4.2** still says read-only Bash for the Evaluator,
   but its definition now allows scratch files.
9. **2.6** lists F8 and F9 before F7.
10. **rng of NaN or outside 0-1** is not defined. The code uses the nearest valid value (NaN as 0).
