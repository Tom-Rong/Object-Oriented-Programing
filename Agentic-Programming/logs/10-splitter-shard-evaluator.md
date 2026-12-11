# 10 - Splitter and Shard - Evaluator report

Doc: DEVELOPMENT_DOC.md v17 (v12-v17 rows, 2.8 incl. Split details v17, Pace/F9/V19, Hit shapes, 2.9 Splitter and Shard row,
3.1-3.5 incl. step 6b, section 5 item 10 with its two extra tests).
Diff base: HEAD eecdd38 (uncommitted working tree). Developer log: logs/10-splitter-shard-developer.md.
The uncommitted DEVELOPMENT_DOC.md changes are the architect's v17 text (expected).

## Verdict: **PASS**

The code follows the v17 rules. There are a few small notes (Observations) and some unclear doc lines (Doc gaps).

I read the diff and the new files, ran the tests and the build, and ran my own simulation (scratch file in the system
temp folder, run with `npx vite-node`). I did not run the game in a browser.

## Checks
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only Splitter and Shard, `ISplitting`, step 6b, the sixth launchable type, drawings in both skins, and the two extra item 10 tests (kind uniqueness, brute-force hits). No other gameplay changed |
| SRP (3.2) | PASS | `Splitter` (projectiles/Splitter.ts) holds its circle, split distance and the one split; `Shard` (projectiles/Shard.ts) is only a radius-6 circle with its kind; both extend `Projectile`. `splitProjectiles` (projectileSteps.ts:34) only replaces due Splitters that are inside. `ProjectileFactory` still only picks and creates |
| ISP (3.1) | PASS | interfaces.ts:19 adds `ISplitting { takeChildren(): Projectile[] }` exactly as planned in 3.1 (type-only import of `Projectile`); nothing else changed. Only `Splitter` implements it; `Shard` implements nothing new |
| Signatures (3.3, 3.5) | PASS | `takeChildren(): Projectile[]`. `splitProjectiles(projectiles, arena)` is step 6b: GameScene.ts:133, after `resolveProjectileHit` (:129) and before `removeOutsideProjectiles` (:135). `Spawner.spawn` / `create(type, position, direction, speed, aimPoint?)` unchanged |
| Rules: values (2.8) | PASS | config.ts:55 `SPLITTER = { radius: 12, speed: 1.0, splitAfter: 250 }`, :57 `SHARD = { radius: 6, speed: 1.2 }`. Speeds in the sim at level 0: Splitter 180, Shard 216 px/s |
| Rules: split (2.8 Split details) | PASS | Splitter.ts:39-47 adds up `|lastMove|`; due in the one frame the sum reaches start-to-aim + 250 (1e-9 tolerance), then never again. projectileSteps.ts:34-56 splits only if the center is inside (closed rectangle); otherwise kept and removed normally. Shards at its center, velocity (uy, -ux) and (-uy, ux) × `shardSpeed` = speed / 1.0 × 1.2 (base × the Splitter's spawn multiplier). New Shards have `lastMove` zero, so step 6 of the split frame checks only the Splitter's move |
| Never removed before splitting / F8 | PASS | A split needs the center inside; removal needs it 12 + 20 px outside. Sim: 0 Splitters removed while due and inside; 0 stationary frames; 0 projectiles removed before entering; all eventually removed |
| Hits (F3, V17) | PASS | Shards are hit-checked from the next frame through `lastMove`. My brute-force check on split frames: 42,626 probe comparisons, 0 mismatches. Developer's HitBruteForce.test.ts covers Crescent turns, Seeker turns, splits and first Shard frames (each with hits and misses) |
| F1-F6 | PASS | No new throw paths (`takeChildren` returns [] for zero speed; non-finite aim point counts as 0). At most one extra projectile per Splitter, so growth stays bounded (10-minute test: under 70 alive). Player and walls unchanged |
| Drawings within 2 px (2.8, 2.9) | PASS | Classic (classicProjectiles.ts:114): corners at r - 0.5 with a 1 px line; miter reach about 0.08 px past r for the hexagon, 0.5 px for the triangle; hit ring 0.5 px. Binary (binaryProjectiles.ts:194, :204): path at r - 0.75, 1.5 px line; hexagon about 0.12 px past, triangle miter about 0.75 px past. All within 2 px |
| Looks (2.9 v17) | PASS | Classic: deep orange hexagon, flat side forward (offset 30 degrees), orange-yellow triangles corner forward. Binary: hexagon outline with `10`, triangle outline with a tiny `1`. Both rotate with direction and show the faint hit ring. Colors are new in each skin (see Observations 1-2) |
| Binary blue (2.9) | PASS | The 2.9 row gives orange only for Classic ("Classic: an orange hexagon ..."); for Binary it only asks for colors no other type uses and not close to the ring's yellows. Blue `#5b7cff` / `#a9bcff` meets this. Earlier types also use different colors per skin (Wave is teal in Classic, pink in Binary), so different colors per skin are already accepted |
| Kind uniqueness (section 5 item 10) | PASS | ProjectileFactory.test.ts: the six launchable types plus the Shard give seven different kinds, and none except the Bolt uses the default |
| Brute-force hit test (section 5 item 10) | PASS | tests/HitBruteForce.test.ts: mixed runs (2 × 60 s from 0 s, 2 × 30 s at the cap), real start and end positions (does not use `lastMove`), 24 probes per turn, split and new-Shard frame, at least 50 hits and 50 misses each |
| Equal chances (2.8 Picking a type) | PASS | `floor(rng × 6)` (ProjectileFactory.ts:39); tests check sixths and about 1/6 each. The Shard is not launchable. Sim: about 12,400-13,200 of each type |
| Architecture (2.7, F7, V3) | PASS | `grep -r phaser src/core`: no matches |
| Pace (2.8, F9, V19) | PASS | See below. Longest empty gap 0.650 s (limit 2.0), slowest entry 0.150 s (limit 1.0), no type below 1.0x |
| Tests | PASS | tests/Splitter.test.ts (23 tests) covers config, shapes, kinds, split distance, due once, float sum, Shard position, direction and speed (incl. a multiplier), long frame, dt <= 0, edge, outside never splits, split-frame hits, no tunneling, border sweeps. Factory, types and pace tests updated for six types |
| Tests run / build | PASS | `npm test`: 26 files, 633 tests pass. `npm run build`: tsc 0 errors, vite build OK |

## Pace simulation (V19)
40 seeds × 60 s per row, dt 1/60, still player, real-shape arena overlap (`tests/arenaOverlap`), all six types plus Shards,
steps 5, 5b and 6b each frame.

| Player | 0-60 s: longest empty gap / slowest entry | From 140 s (cap): gap / entry | Splits / Splitters leaving unsplit |
|---|---|---|---|
| center (640, 400) | 0.000 s / 0.133 s | 0.000 s / 0.067 s | 1988 / 0 |
| top edge (640, 14) | 0.000 s / 0.150 s | 0.000 s / 0.067 s | 663 / 1322 |
| left edge (14, 400) | 0.000 s / 0.100 s | 0.000 s / 0.050 s | 433 / 1599 |
| corner (14, 14) | 0.200 s / 0.083 s | 0.050 s / 0.067 s | 16 / 1972 |
| far corner (1266, 786) | 0.650 s / 0.133 s | 0.083 s / 0.067 s | 13 / 1959 |
| random place per spawn | 0.000 s / 0.133 s | 0.000 s / 0.067 s | 1159 / 868 |

No projectile was removed before entering the arena.

| Type | Speed at level 0 | Avg / max time inside the arena (all rows) | Nominal crossing at level 0 (800 px / 1280 px) |
|---|---|---|---|
| Bolt | 180 px/s (1.0x) | 2.60 s / 8.37 s | 4.4 s / 7.1 s |
| Lance | 270 px/s (1.5x) | 1.87 s / 5.85 s | 3.0 s / 4.7 s |
| Wave | 216 px/s (1.2x) | 2.33 s / 7.07 s | 3.7 s / 5.9 s |
| Crescent | 198 px/s (1.1x) | 4.92 s / 14.87 s (there and back) | 4.0 s / 6.5 s one way |
| Seeker star | 180 px/s (1.0x) | 2.68 s / 8.55 s | 4.4 s / 7.1 s |
| Splitter | 180 px/s (1.0x) | 2.52 s / 8.35 s (until split or exit) | 4.4 s / 7.1 s |
| Shard | 216 px/s (1.2x) | 1.09 s / 6.05 s (from its split) | 3.7 s / 5.9 s |

These match the developer's figures (0.600 s gap, 0.150 s entry). No limit is close.

My split-rule checks over 4,272 splits found 0 errors. Every split was inside the arena, never before the split distance, and
at most one frame's move after it. Each split made exactly two Shards (radius 6) at the Splitter's center, at 90 degrees and
opposite each other, at 1.2 × base × the spawn multiplier, with `lastMove` zero and no split or turn ability.

## FAIL items
None.

## Observations (not failures)
1. **Classic Shard vs Classic Lance colors.** Shard `0xffb020` (hue about 39 degrees) and Lance `0xff9800` (about 36 degrees) are
   different values, but they look very close. The doc asks for "orange-yellow" while the Lance is already orange, so the
   developer followed the doc. Shape and size differ a lot (6 px triangle vs 100 px capsule). The architect should compare
   them in V18. The Classic Splitter `0xff5a1f` sits between the Bolt red and the Lance orange; this is the same question
   the developer raised (design issue 5).
2. **Binary blues near the cyan.** The Binary armed ring and the stunned player use cyan `#5cd6ff` (about 195 degrees). The
   Splitter `#5b7cff` and Shard `#a9bcff` (about 225-230 degrees) are a different hue but the same color family.
   Readability (2.9) holds on paper; the architect should confirm it in V18.
3. **Splits are rare near edges and corners.** With a still player in a corner only about 1% of Splitters split, because
   aim + 250 px lies outside the arena (16 of 1,988 runs). This is what 2.8 says ("If it leaves the arena first, it does
   not split"), but a player who stays near the walls will rarely see a Shard.
4. **Due for one frame only** (Splitter.ts:42). If step 6b were ever skipped in a frame, that Splitter would never split.
   GameScene always runs 6b, and the doc says "never later", so this is correct. It does make `splitProjectiles` required
   every frame.
5. **Type cycle** `interfaces.ts` → `Projectile` (type-only import). This is allowed and has no runtime effect.
6. Not checked in a browser: V18 (recognizable, dodgeable, fun; P-burst fps with mixed types, including Shards) is still for the architect.

## Doc gaps
1. **3.3 UML** has no box for `splitProjectiles`, and no members for `Splitter` (`splitAfter`, `shardSpeed`, `due`) or `Shard`.
   `ISplitting` is in the diagram but not in the interface list at the top of it (the same gap as `IRetargeting`).
2. **"Left" and "right"** are not defined for a y-down screen. The developer used "as seen on screen" and returns [left, right].
   Nothing depends on the order, but the doc could say so.
3. **"Inside the arena"** for the split: edge inclusive or not. The code uses the closed rectangle (the edge counts as inside).
4. **"Colors no other type uses"** has no minimum difference, so very close shades (Observation 1) count as different.
   A rule such as a hue gap, or naming the Binary colors as 2.9 does for Classic, would settle it.
5. **Split chance by position** (Observation 3): the doc does not say whether a Splitter should usually split for players
   near the walls. If it should, the split distance would need a cap (for example "or at the arena edge, whichever comes first").
6. **Non-finite aim point** for a Splitter is not defined (the code uses distance 0, which means a split after 250 px). The Spawner
   always passes a finite aim point, so this is reachable only in tests.

---

## v18 re-evaluation: fixed split distance

Doc: DEVELOPMENT_DOC.md v18 (v18 row, 2.8 types table, Path rule, Split details). The Splitter splits once it has flown
**400 px from its start**, whatever its aim point or the player. All other split rules from v17 are unchanged.
Developer log: the "v18 follow-up" section of logs/10-splitter-shard-developer.md.

### Verdict (v18): **PASS**

### Checks (v18)
| Check | Result | Notes |
|---|---|---|
| Scope | PASS | Only config.ts, Splitter.ts, ProjectileFactory.ts and two test files changed. Skins, GameScene, `projectileSteps.ts`, `Shard`, `interfaces.ts` are the same as in the v17 review |
| New rule (2.8 v18) | PASS | config.ts:55 `SPLITTER = { radius: 12, speed: 1.0, splitDistance: 400 }`. Splitter.ts:35-43: due in the frame where the summed `|lastMove|` reaches 400 px (1e-9 tolerance), once only. No aim point is used (constructor `(position, velocity)`, Splitter.ts:24; factory ProjectileFactory.ts:28). The `splitAfter` field and the non-finite aim point case are gone |
| Unchanged rules | PASS | Still: only if its center is inside, never later; Shards at its center, 90 degrees left and right, 1.2 × base × spawn multiplier, `lastMove` zero; step 6b order in GameScene.ts:133 |
| SRP / ISP / signatures | PASS | `ISplitting.takeChildren()` and `splitProjectiles(projectiles, arena)` unchanged. The factory still passes `aimPoint` to the Seeker star (`create(..., aimPoint?)` unchanged, as 3.3 requires) |
| F1-F6, F8 | PASS | Sim: 0 stationary frames, 0 removed before entering, 0 Splitters removed while due and inside, everything removed eventually |
| Hits (F3, V17) | PASS | My brute-force probes on split frames: 110,587 comparisons, 0 mismatches. HitBruteForce.test.ts passes unchanged |
| Architecture (V3) | PASS | `grep -r phaser src/core`: no matches |
| Pace (V19) | PASS | Longest empty gap 0.650 s (limit 2.0), slowest entry 0.150 s (limit 1.0), no type below 1.0x |
| Tests | PASS | Splitter.test.ts: new test (line 84) that 200 Spawner launches toward random places and the corner split after 400 px flown, within one step. Other distances moved from 850 to 400 px. The factory aim-point check for the Splitter was removed |
| Tests run / build | PASS | `npm test`: 26 files, 632 tests pass (633 - 2 + 1, matches the developer log). `npm run build`: tsc 0 errors, vite build OK |

### Split rules and how often Splitters split (my simulation, v18)
I used the same simulation as above, but checked "split at 400 px flown, at most one frame late". 0 errors.

| Player | 0-60 s: gap / entry | Cap: gap / entry | Splits / Splitters leaving unsplit | v17 for comparison |
|---|---|---|---|---|
| center (640, 400) | 0.000 s / 0.150 s | 0.000 s / 0.067 s | 2041 / 0 (100%) | 1988 / 0 |
| top edge (640, 14) | 0.000 s / 0.150 s | 0.000 s / 0.067 s | 2041 / 0 (100%) | 663 / 1322 |
| left edge (14, 400) | 0.000 s / 0.100 s | 0.000 s / 0.050 s | 2041 / 0 (100%) | 433 / 1599 |
| corner (14, 14) | 0.200 s / 0.117 s | 0.050 s / 0.067 s | 1435 / 571 (72%) | 16 / 1972 |
| far corner (1266, 786) | 0.650 s / 0.133 s | 0.083 s / 0.067 s | 1496 / 587 (72%) | 13 / 1959 |
| random place per spawn | 0.000 s / 0.133 s | 0.000 s / 0.067 s | 2030 / 30 (98.5%) | 1159 / 868 |

These match the developer's split rates (100 / 100 / 100 / 72 / 72 / 98.5%) and pace figures.

| Type | Speed at level 0 | Avg / max time inside the arena |
|---|---|---|
| Splitter | 180 px/s (1.0x) | 1.42 s / 7.17 s (until split or exit; 400 px takes about 2.2 s at base speed) |
| Shard | 216 px/s (1.2x) | 1.18 s / 6.10 s (22,168 Shards, was 8,544) |
| Others | unchanged | Bolt 2.59 / 8.37, Lance 1.87 / 5.80, Wave 2.34 / 7.07, Crescent 4.93 / 14.87, Seeker 2.67 / 8.55 s |

### FAIL items (v18)
None.

### Observations (v18)
1. Observation 3 above (rare splits near walls) is fixed. At edges every Splitter now splits. In corners 28% still leave
   first: they enter near the corner at a steep angle and leave through the next side before 400 px. The doc allows this
   ("If it leaves the arena first, it does not split").
2. The 400 px count starts at the spawn point, which is up to 12 px outside the arena, so it splits about 388-400 px inside.
   This matches "from its start" in the doc.
3. More Shards are now alive at once (about 2.6 times as many over the same runs). The 10-minute test keeps the cap of under 70 alive and
   passes. The P-burst frame rate with mixed types (V18, F2) is still for the architect to check in a browser.
4. Observations 1, 2, 4-6 above (colors, due for one frame only, type cycle, no browser check) are unchanged.

### Doc gaps (v18)
- Gaps 5 (split chance by position) and 6 (non-finite aim point) above no longer apply.
- The "Split details" heading still says v17 although its first bullet is v18. It could be marked "(v17, v18)".
- The 400 px value is "pending architect confirmation" (v18 row).
- Gaps 1-4 above are unchanged.
