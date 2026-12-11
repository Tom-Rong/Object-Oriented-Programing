# 10 - Splitter and Shard - Developer report

## Task
Backlog item 10 (doc v17): the Splitter and the Shard, with unit tests and drawings in both skins, plus the two
extra tests from the item 9 reviews (every type has its own `kind`; a brute-force hit test that covers turn and split frames).
Doc sections: 2.8 (types table, Picking a type, Pace, Path rule, Split details v17, Turn details, Hit shapes),
2.9 (Splitter and Shard row), 3.1 (`ISplitting`), 3.2, 3.3, 3.5 (step 6b), section 5 item 10, F3, F5, F8, F9, V15-V20.
DEVELOPMENT_DOC.md was not edited. Nothing was committed.

## Plan
- Core: config values, `ISplitting`, two new kinds, `Shard` and `Splitter` classes.
- New frame step 6b `splitProjectiles(projectiles, arena)`, called in GameScene after the hit check and before removal.
- `LAUNCHABLE_TYPES` gets the Splitter: six types, 1/6 each. The Shard is not launchable.
- Drawings in Classic and Binary (the `Record<ProjectileKind, ...>` maps would not compile without them).
- Tests: Splitter/Shard rules, the `kind` test, a brute-force hit test, the six-type updates, and the pace check (V19).

## Files changed
| File | Doc section |
|---|---|
| `src/core/config.ts` | 2.8: `SPLITTER` (radius 12, 1.0x, split 250 px past the aim point), `SHARD` (radius 6, 1.2x) |
| `src/core/interfaces.ts` | 3.1: added the planned `ISplitting { takeChildren(): Projectile[] }` (type-only import of `Projectile`; nothing existing changed) |
| `src/core/Projectile.ts` | 2.8: `ProjectileKind` gets `'splitter' \| 'shard'` |
| `src/core/projectiles/Shard.ts` (new) | 2.8 Split details: circle radius 6, kind `shard`, flies straight, never splits or turns |
| `src/core/projectiles/Splitter.ts` (new) | 2.8 Split details, 3.1 `ISplitting`: circle radius 12, kind `splitter`, counts how far it has flown, gives two Shards once |
| `src/core/ProjectileFactory.ts` | 2.8 Picking a type: sixth entry, the Splitter (gets the aim point like the Seeker star) |
| `src/core/projectileSteps.ts` | 3.5 step 6b: new `splitProjectiles(projectiles, arena)` |
| `src/game/scenes/GameScene.ts` | 3.5 step 6b: `splitProjectiles` after `resolveProjectileHit`, before `removeOutsideProjectiles` |
| `src/game/skins/classicProjectiles.ts` | 2.9: Classic hexagon and triangle |
| `src/game/skins/binaryProjectiles.ts` | 2.9: Binary hexagon with `10`, triangle with a tiny `1` |

## How the rules were built
- **Split distance.** The Splitter adds up `|lastMove|` each frame. When the sum reaches start-to-aim-point + 250 px
  (1e-9 px tolerance), it is *due*. It is due only in that frame: the next `update` clears it, and it can never be due again.
- **Only inside.** `splitProjectiles` checks the center against the arena (closed rectangle, edge counts as inside).
  If the center is inside, it calls `takeChildren()` and puts the two Shards in the Splitter's place in the list.
  If not, it keeps the Splitter. Since the due window has then passed, it never splits and is removed normally.
- **Shards.** Both start at the Splitter's center (own copies of the point). Left = a quarter turn left of its
  direction on screen (y points down), right = the other way. Speed = Splitter speed / 1.0 x 1.2, so it is
  1.2 x base speed x the Splitter's spawn multiplier. A new Shard has `lastMove` zero and is hit-checked from the next frame.
- **Order in a frame.** Move (5), retarget (5b), hit check (6, the Splitter's own move counts), split (6b), remove.
- **Never removed before splitting.** A Splitter only splits with its center inside, and removal needs it 12 + 20 px outside.

## How they look (2.9)
| | Classic | Binary |
|---|---|---|
| Splitter | Deep orange hexagon (`0xff5a1f`, light edge), one flat side forward; faint ring = hit circle | Blue hexagon outline (`#5b7cff`), one flat side forward, `10` inside; faint ring = hit circle |
| Shard | Orange-yellow triangle (`0xffb020`), one corner forward; faint ring = hit circle | Light blue triangle outline (`#a9bcff`) with a tiny `1`, one corner forward; faint ring = hit circle |

- Both rotate with their direction. Corners are 0.5 px (Classic) or 0.75 px (Binary) inside the hit circle; the
  sharpest line corner (Binary triangle, miter) reaches at most about 0.75 px past it. The 2.8 limit is 2 px.
- Binary pictures are painted once per page load (same `ART` map). Nothing is created per frame.

## Tests added
- `tests/Splitter.test.ts` (new, 23 tests): config; shapes and kinds; the Shard is not launchable; split distance from
  the Spawner's aim point (also a NaN target and a non-finite aim point); not due before, due in the reaching frame,
  children only once; exact float sum; Shard positions, directions (left/right on screen) and speed with a 1.5x multiplier;
  long frame; dt <= 0; `splitProjectiles` keeps order and returns a new array; leaves the arena first -> never splits;
  center exactly on the edge splits; a skipped due Splitter is never due again; Shards fly straight and are removed;
  split-frame hit is the Splitter's own move; new Shards are hit-checked only from the next frame; a Shard kills a
  still, stunned or immune player; no tunneling at 20000 px/s; 1206 spawns from all over the border at random speeds
  (every projectile moves every frame, at most one split, always inside, nothing removed before entering).
- `tests/HitBruteForce.test.ts` (new, 1 test, section 5 item 10): mixed runs of all six types (2 x 60 s from 0 s and
  2 x 30 s at the cap) with a wandering player. Every projectile, every frame, is compared with a brute-force check
  (2000 time samples of the real start and end positions; results within 0.05 px of touching are skipped).
  Every turn frame (Crescent, Seeker star), split frame and first Shard frame gets 24 extra probe players inside the arena.
  Covered: 7152 decided comparisons; Crescent turn 67 frames, Seeker turn 63, split 43, new Shard 86, each with
  over 900 hits and 98+ misses. Check: switching the hit check back to `velocity x dt` makes this test fail
  (on a Seeker turn frame); the code was restored.
- `tests/ProjectileFactory.test.ts`: sixths; new test that the six launchable types and the Shard have seven different
  kinds and none but the Bolt uses the default; 1/6 each; out-of-range rolls pick type 5; Splitter speed and aim point.
- `tests/ProjectileTypes.test.ts`: the 10-minute mixed run calls `splitProjectiles`, expects 6 types at about 1/6,
  checks that only Splitters leave the list there and only Shards join it, and counts `removed = spawned - splits + shards`;
  the 100-burst test runs steps 5b and 6b; the start-position tests now include the Splitter.
- `tests/paceSimulation.ts`: calls `splitProjectiles` each frame.

## Pace (2.8, V19)
The pace tests in `ProjectileTypes.test.ts` pass with all six types. A longer run (40 seeds x 60 s per row, temporary
file, deleted afterward):

| Start | Player | Longest empty gap (limit 2.0 s) | Slowest entry (limit 1.0 s) | Removed before entering |
|---|---|---|---|---|
| 0 s | center / top edge / left edge / random | 0.000 s | 0.150 s | 0 |
| 0 s | corner (14, 14) | 0.250 s | 0.133 s | 0 |
| 0 s | far corner | 0.600 s | 0.100 s | 0 |
| 140 s (cap) | all six | 0.100 s | 0.067 s | 0 |

No type is slower than 1.0x (Shards are 1.2x). The 10-minute run stays under 70 projectiles alive (limit raised from 60
in the test, because a split adds one projectile).

## Build/test result
- `npm test`: pass, 26 files, 633 tests (609 before, of which 8 failed until updated for six types; +23 Splitter, +1 brute force).
- `npm run build`: pass (tsc with no errors, vite build OK).
- `grep phaser src/core`: no matches.
- Not checked in a browser. Looks, colors and frame rate with a mixed P burst need the architect's V18 check.

## Design issues / choices
1. **Where "only inside" is checked.** The Splitter knows when it is due; `splitProjectiles(projectiles, arena)`
   checks the center against the arena (that is what its `arena` parameter is for). The Splitter needs no arena.
   A due Splitter that is outside is skipped and is never due again.
2. **"Left" and "right"** are as seen on screen (y down): flying right, the left Shard flies up. The order of
   `takeChildren()` is [left, right].
3. **Due only in one frame.** If step 6b were skipped in that frame (not the case in GameScene), it would not split later.
4. **Non-finite aim point:** counts as distance 0, so it splits after 250 px (the Spawner always gives a finite one).
5. **Binary colors are blue**, not orange: the Binary Lance and Bolt already use orange and red-pink, and 2.9 only
   requires colors no other type uses. Classic follows the doc (deep orange; the Lance is a lighter orange `0xff9800`).
   The architect should confirm the Classic Splitter and Lance are easy to tell apart (different shape, size and shade).
6. `ISplitting` in `interfaces.ts` needs a type-only import of `Projectile` (a type cycle, which TypeScript allows).
7. The 3.3 UML has no box for `splitProjectiles` or `Splitter.due` / `splitAfter` / `shardSpeed`; the doc could list them.

## v18 follow-up: fixed split distance
Architect: "instead of a distance away from you make it so that it has a set distance before it splits". Doc v18: 2.8
Splitter row, Path rule, Split details. The Splitter now splits after flying **400 px from its start**, whatever its aim
point or the player. Everything else is unchanged (only if its center is inside then, never later, Shards 1.2x,
90 degrees left and right, step 6b).

| File | Change |
|---|---|
| `src/core/config.ts` | `SPLITTER = { radius: 12, speed: 1.0, splitDistance: 400 }` (was `splitAfter: 250` past the aim point) |
| `src/core/projectiles/Splitter.ts` | Constructor is now `(position, velocity)`; the aim point, the `splitAfter` field and the non-finite aim point case are removed. Due when the flown distance reaches `SPLITTER.splitDistance` (1e-9 px tolerance) |
| `src/core/ProjectileFactory.ts` | The Splitter entry no longer uses the aim point (the Seeker star still does, so `build`/`create` keep it) |
| `tests/Splitter.test.ts` | Distances moved from 850 to 400 px. The two aim point tests are replaced by one: 200 Spawner launches toward random places and the corner all split after 400 px flown (within one step) |
| `tests/ProjectileFactory.test.ts` | Removed the Splitter aim point check |

The brute-force hit test (`tests/HitBruteForce.test.ts`) and the pace simulation needed no code change. They run
with the new rule and pass.

**How often a Splitter splits now** (5000 Splitter launches per row, still player, 60 fps, base speed and cap
speed give the same result within 0.1%):

| Player | Splits |
|---|---|
| center (640, 400) | 100% |
| top edge (640, 14) | 100% |
| left edge (14, 400) | 100% |
| corner (14, 14) | 72% |
| far corner (1266, 786) | 72% |
| random place each launch | 98.5% |

The ones that do not split near a corner start on a side close to the corner and fly at a steep angle out of the
next side before 400 px.

**Pace (same 40 seeds x 60 s per row as above).** The numbers did not change: longest empty gap 0.600 s (far corner,
0 s start; limit 2.0 s), slowest entry 0.150 s (limit 1.0 s), 0 removed before entering; at the cap at most 0.100 s / 0.067 s.

**Results.** `npm test`: 26 files, 632 tests pass (633 - 2 aim point tests + 1 new test). `npm run build`: pass.
`grep phaser src/core`: no matches. Not checked in a browser.

**Design issues:** none. A note: the 400 px count starts at the spawn point, which is up to 12 px outside the arena,
so the split happens about 388-400 px inside, as the doc says ("from its start").
