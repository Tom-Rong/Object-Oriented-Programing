# 09 - Crescent and Seeker star - Evaluator report

Doc: DEVELOPMENT_DOC.md v16 (v15 and v16 rows, 2.8 incl. Turn details and Pace, 2.9 Crescent and Seeker star row, 3.1-3.5).
Diff base: HEAD e9d3781 (uncommitted working tree). Developer log: logs/09-crescent-seeker-developer.md (incl. the v16 section).

## Verdict: **PASS**

The code follows the v15/v16 rules. There are a few small notes (Observations) and unclear doc lines (Doc gaps).

I read the diff and the new files, ran the tests and the build, and ran my own simulation (scratch file in the system
temp folder, run with `npx vite-node`). I did not run the game in a browser.

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only Crescent and Seeker star, their drawings in both skins, and the v16 recorded choices (`aimPoint`, step 5b, `lastMove`, `kind`). No Splitter/Shard, no `ISplitting`. The doc diff is the architect's v15/v16 text |
| SRP (3.2) | PASS | `Crescent` holds its circle, return point and one turn; `SeekerStar` its circle, halfway distance and one decision; both extend `Projectile`. `retargetProjectiles` (projectileSteps.ts:20) only passes the player position on. `ProjectileFactory` still only picks and creates; `Spawner` only adds the aim point (Spawner.ts aimPoint) |
| ISP (3.1) | PASS | interfaces.ts adds `IRetargeting { retarget(playerPos: Vec2): void }` exactly as planned in 3.1; nothing else changed. Only `SeekerStar` implements it (SeekerStar.ts). `Crescent` implements no new interface |
| Signatures (3.3, v16) | PASS | `create(type, position, direction, speed, aimPoint?)` (ProjectileFactory.ts:45). `retargetProjectiles(projectiles, playerPos)` in step 5b right after `moveProjectiles` (GameScene.ts:124). `lastMove` (Projectile.ts:26, set at :45/:48) is used by `resolveProjectileHit`. `kind` (Projectile.ts:20). `Spawner.spawn` unchanged |
| Rules: values (2.8) | PASS | config.ts: Crescent radius 18 (v16), 1.1x, shift 200; Seeker radius 9, 1.0x, 120 px. Speeds checked in the sim: Bolt 180, Lance 270, Wave 216, Crescent 198, Seeker 180 px/s at level 0 |
| Rules: Crescent turn (2.8 Turn details, v16 edge cases) | PASS | Crescent.ts:29-39 turns once, at the end of the frame, when the center is outside after having been inside; "been inside" is tested along the whole frame's move (corner clip). Turn keeps the speed and ignores the player. Return point (:46-61): starting side = side the start is outside of, nearest side if inside, 200 px toward more room, tie toward the larger coordinate, clamped. Never entered → never turns |
| Rules: Seeker turn | PASS | SeekerStar.ts:47-53: decides once when distance flown ≥ half of start→aim point (1e-9 tolerance); `distance >= 120` turns, so exactly 120 turns; NaN does not turn. Uses the player position after this frame's move (step 5b). Aim point = Spawner target or arena center |
| Crescent never removed before turning | PASS | Turn happens in `update` (step 5), removal at end of step 6. Worst case 450 × 1.1 × 0.05 = 24.75 px outside < 18 + 20 = 38 px. Sim: 0 of 13,611 Crescents removed unturned; 0 Seekers removed undecided |
| Hits in turn frames (F3, v16) | PASS | projectileSteps.ts uses `p.lastMove` (zero move when dt ≤ 0). Brute-force check in my sim: 86,837 frames incl. 20,000 turn frames, 0 mismatches |
| F1-F6, F8 | PASS | No new throw paths (`turnToward` ignores zero/non-finite targets). Every projectile moved every frame (0 stationary frames), none removed before entering, all eventually removed. Player and walls unchanged |
| Drawings within 2 px (2.8, 2.9) | PASS | Classic Crescent: cut from the hit circle, 1 px edge → 0.5 px over; horn miter (33.6° tip) ≈ 0.6 px. Classic Seeker: tips at r − 1 with a 2 px line; with a Canvas miter join a tip reaches ≈ 1.5 px past r (WebGL joins less). Binary: Crescent ≈ 0.2 px (horn miter), Seeker ≈ 1.1 px (texture scaled 1/2 back to game size). All ≤ 2 px |
| Looks (2.9 v15/v16) | PASS | Crescent: thick (front = full radius), clearly larger than the player (18 vs 14); Binary arc of 7 alternating digits; faint hit ring in both skins. Seeker: four-point star, Binary `1` inside; dimmer after its decision in both (classicProjectiles.ts:43, binaryProjectiles.ts variant). Both rotate with direction; new colors not used by other types |
| Exhaustive kind→drawing map | PASS | `Record<ProjectileKind, …>` in classicProjectiles.ts:36 and binaryProjectiles.ts:45; a missing kind is a compile error. See Observation 1 |
| Equal chances (2.8 Picking a type) | PASS | Five built types, `floor(rng × 5)`; tests check fifths and ≈1/5 each over 30,000 picks. Six once item 10 adds Splitter (section 5 item 8 note) |
| Architecture (2.7, F7, V3) | PASS | `grep -r phaser src/core`: no matches |
| Pace (2.8, F9, V19) | PASS | See below. Longest empty gap 0.600 s (limit 2.0), slowest entry 0.150 s (limit 1.0), no type below 1.0x |
| Tests | PASS | tests/TurningProjectiles.test.ts (30 tests) covers config, both turn rules, edge cases, 120 px boundary, once-only, long frame, turn-frame hit, stunned/immune kills, border sweeps; factory/spawner/types tests updated |
| Tests run / build | PASS | `npm test`: 24 files, 597 tests pass. `npm run build`: tsc 0 errors, vite build OK |

## Pace simulation (V19)
40 seeds × 60 s per row, dt 1/60, still player, real-shape arena overlap (`tests/arenaOverlap`), all five types, `retargetProjectiles` each frame.

| Player | 0-60 s: longest empty gap / slowest entry | From 140 s (cap): gap / entry |
|---|---|---|
| center (640, 400) | 0.000 s / 0.150 s | 0.000 s / 0.067 s |
| top edge (640, 14) | 0.000 s / 0.133 s | 0.000 s / 0.067 s |
| left edge (14, 400) | 0.000 s / 0.100 s | 0.000 s / 0.050 s |
| corner (14, 14) | 0.600 s / 0.117 s | 0.000 s / 0.067 s |
| far corner (1266, 786) | 0.050 s / 0.117 s | 0.017 s / 0.067 s |
| random place per spawn | 0.000 s / 0.133 s | 0.000 s / 0.067 s |

| Type | Speed at level 0 | Avg / max time inside the arena (all rows) | Nominal crossing at level 0 (800 px / 1280 px) |
|---|---|---|---|
| Bolt | 180 px/s (1.0x) | 2.57 s / 8.33 s | 4.4 s / 7.1 s |
| Lance | 270 px/s (1.5x) | 1.84 s / 5.88 s | 3.0 s / 4.7 s |
| Wave | 216 px/s (1.2x) | 2.37 s / 7.05 s | 3.7 s / 5.9 s |
| Crescent | 198 px/s (1.1x) | 4.86 s / 14.85 s (there and back) | 4.0 s / 6.5 s one way |
| Seeker star | 180 px/s (1.0x) | 2.65 s / 8.70 s | 4.4 s / 7.1 s |

Matches the developer's figures (0.617 s gap in their run, 0.150 s entry). No limit is close.

## FAIL items
None.

## Observations (not failures)
1. **`kind` defaults to `'bolt'`** (Projectile.ts:20). The `Record` makes every *kind* need a drawing, but a new subclass that
   forgets `override readonly kind` is silently drawn as a Bolt. Item 10 (Splitter, Shard) should add a test that every
   launchable type has its own kind (ProjectileFactory.test.ts already checks five different kinds for the current list).
2. **`create` without `aimPoint`** uses a point 1000 px ahead (ProjectileFactory.ts:45-49). Only tests hit this path (the Spawner
   always passes one); the doc does not define a default.
3. **`velocity` is now changed in place** by `turnToward` (Projectile.ts:64). 3.2 still describes `Projectile` as "a fixed velocity";
   2.8 allows the turns, and the field stays `readonly` as a reference.
4. **Classic Seeker tip** relies on the miter join: about 1.5 px past the hit circle in the Canvas renderer, inside the 2 px limit
   but closer to it than the comment ("stays within it", classicProjectiles.ts:94) says.
5. **Binary Seeker gold `#ffe14d`** is near the pale yellow of the arming ring (`#fff3a0`). Different elements, but the architect
   may want to compare them in V18.
6. Not checked in a browser: V18 (recognizable, dodgeable, fun; P burst fps with mixed types) is still for the architect.

## Doc gaps
1. **Six vs five types.** 2.8 "Picking a type" says six launchable types; section 5 item 8 only says "until items 9-10". Five until
   item 10 is the reasonable reading; the doc could say so.
2. **3.3 UML** `Projectile` box does not list `lastMove` or `kind` (recorded in v16 text), nor `speed`/`turnToward`. `Crescent`
   (`returnPoint`, `turned`) and `SeekerStar` (`decideAfter`, `decided`, `turned`) have no members in the diagram.
3. **"Halfway"** is measured as distance flown (equal to straight-line progress here). The decision happens at the end of the frame
   that reaches it, so it can be up to one frame's move (≤ 22.5 px) past halfway; 2.8 "Turns ... at the end of the frame" allows this.
4. **How much of the hit circle a drawing must fill.** 2.8 limits only overreach (2 px). The star fills a small part of its
   circle; the faint ring (2.9) is the only cue. A minimum fill or ring opacity is not defined.
5. **Crossing time.** Pace has limits for gaps and entry but none for how long one projectile stays in the arena; a Crescent
   can stay about 15 s at base speed on a corner-to-corner round trip. Not a waiting problem, but undefined.
6. **Crescent leaving through its own starting side** (only possible after a corner clip) is not described; the code still turns
   toward the return point and the projectile leaves normally.
