# Dodge Arena — Development Document

| Version | Date | Summary |
|---|---|---|
| v1 | 2026-12-01 | Initial purpose, design, class/UML design, agent specifications, validation plan |
| v2 | 2026-12-01 | Player starts at arena center. Fixed wall layout replaced by stun walls that spawn on a timer at random points on a ring around the player; added `WallSpawner` |
| v3 | 2026-12-01 | Playtest feedback: arena enlarged to 1280 × 800 (scaled down to fit smaller windows, never above 1280 × 800), player speed raised to 320 px/s, start moved to the new center (640, 400) |
| v4 | 2026-12-01 | Only one stun wall at a time: the spawner checks for a live wall before spawning and skips while one exists (was max 4, which could never be reached). Wall spawn check slowed from every 3.0 s to every 10.0 s for now. Stun no longer pushes the player: they are frozen in place, and `applyStun(wall)` drops its `from` parameter |
| v5 | 2026-12-01 | Each wall can stun the player only once (`StunWall.spent`). Wall lifetime cut from 8.0 s to 4.0 s. Frame step 3 now says "not stunned or immune" and is done by the `resolveWallStun` function |
| v6 | 2026-12-01 | Pre-item-4 decisions (defaults chosen by Claude while the architect was away; confirmed by the architect): frame time capped at 50 ms; swept test uses both start and end positions of player and projectile; interim game-over screen inside GameScene until item 7; projectiles use base values until item 5; projectiles are lethal even while stunned or immune; spawn point uniform along the whole border (architect: "spawn from anywhere along the sides"); first projectile at 1.0 s; zero-length aim falls back to the arena center |
| v7 | 2026-12-01 | Architect: the stun wall is now a **ring (cage) centered on the player** instead of a square beside them (inspired by Veigar's "Event Horizon" cage). Touching the ring stuns. Ring radius 150 px, band 8 px wide, with a quick 0.3 s flashing warning before it can stun. The ring spawns exactly where the player stands, so `WallSpawner.spawn` no longer needs `rng`, an arena-fit check or retries. New `ring` bounds kind and `CollisionSystem.circleRing`. Interval (10 s), lifetime (4 s), one at a time, once per wall and freeze-in-place are unchanged. Architect follow-up: "flash a warning very quickly, the size should be a bit larger" (radius 120 → 150, warning 0.3 s). Band width and ring past the arena edge confirmed by the architect after a play-through |
| v8 | 2026-12-01 | Item 5 details (defaults chosen by Claude, confirmed by the architect): difficulty is a step function of run time (`level = floor(elapsed / 10)`), applied to projectiles at spawn time only; `Spawner` treats intervals below 1 ms as 1 ms so the catch-up loop is bounded; dev-only `DebugTools` (P key: 100 projectiles; FPS counter bottom-left) |
| v9 | 2026-12-02 | Item 6. Architect: the dash is now a **teleport (blink)**, modeled on Flash from League of Legends; `DashAbility` becomes `BlinkAbility`. Details (defaults chosen by Claude, confirmed by the architect): nothing between the start and the landing point matters (rings and projectiles are passed over), only the landing spot counts; a closer cursor gives a shorter blink; a blink clears the move target. Range stays 150 px (confirmed by the architect). Fix: hits are checked before off-screen projectiles are removed (`updateProjectiles` split into `moveProjectiles` and `removeOutsideProjectiles`). Right-click presses that start outside the canvas are ignored (2.1) |
| v10 | 2026-12-02 | Item 7 (score, HUD, screens) details, defaults chosen by Claude, confirmed by the architect (2.3 "Score details", "HUD", "Screens"). `ScoreManager.time` replaces GameScene's `elapsed`. New `IStorage`, `BrowserStorage`, `PointerState`. The interim game over is removed. Architect: time at the bottom, cooldown and game over go ahead; **no restart for now**; HUD 50% see-through. MenuScene is deferred too (not in the architect's list) |
| v11 | 2026-12-03 | Architect: the game-over screen gets a **Restart button** (2.3 Screens). MenuScene is still not built. Button details (left click only, 0.3 s delay, no keyboard key) are defaults chosen by Claude, confirmed by the architect |
| v12 | 2026-12-03 | Design phase 2. Architect: projectiles of different lengths and sizes, inspired by popular League of Legends skills to dodge; unique shapes and abilities (no copies); a touch works as before; projectiles must not just sit mid-map and disappear, they fly all the way across the map; every type is simply a possible projectile from the start of a run (no boss-like unlocks); validation stays programmer in the loop. New 2.8, F8, V15-V18, backlog items 8-10. **Not built yet.** The types are confirmed by the architect; remaining numbers and details are defaults chosen by Claude |
| v13 | 2026-12-03 | Architect, after playing item 8: projectiles must not appear half inside the map (they start fully outside); Wave is faster ("it feels like I am waiting forever"); the game must not feel like a waiting game, and the Evaluator checks this (2.8 Pace, F9, V19). Numbers (Wave 0.7x to 1.2x, Splitter 0.9x to 1.0x, pace limits) are defaults chosen by Claude |
| v14 | 2026-12-03 | Architect: a different skin for the game with a 1 and 0 (binary) design. New 2.9, V20, backlog item 11 (built before items 9-10). Details (K key, both skins kept, Binary first, colors) are defaults chosen by Claude, pending architect confirmation |
| v15 | 2026-12-03 | Architect: start item 9 (Crescent and Seeker star). Added how both look in each skin and the exact turn rules (2.8 Turn details, 2.9); these are defaults chosen by Claude, pending architect confirmation |
| v16 | 2026-12-10 | Architect, after playing item 9: "the crescent needs to be a bit larger than the normal circle"; the Binary skin is liked. Crescent hit circle radius 14 → 18 (larger than the player's 14) and a thicker crescent shape (the numbers are defaults chosen by Claude). Recorded the developer's choices from item 9 (architect: yes): `aimPoint` for `create`, frame step 5b `retargetProjectiles`, `lastMove` for hits, `kind` for drawings, and Crescent edge cases |
| v17 | 2026-12-10 | Architect: start item 10 (Splitter and Shard); equal chances for all types from the start are "ok for now" (section 6). Added Split details (2.8), Splitter and Shard looks (2.9), frame step 6b `splitProjectiles`, and item 10 extra tests from the item 9 reviews. The details are defaults chosen by Claude, confirmed by the architect ("the choices are fine") |
| v18 | 2026-12-10 | Architect, after the item 10 review: "instead of a distance away from you make it so that it has a set distance before it splits". The Splitter now splits after flying a fixed 400 px from its start, no matter where the player is (was: distance to its aim point + 250 px, which rarely split for players near the walls). 400 px is a default chosen by Claude, confirmed by the architect |
| v19 | 2026-12-10 | Architect: "make the split try to hit the player instead" and "change the rings cooldown to 15". Then, after a first try with a 20 degree spread that rarely hit a still player, the architect: "have the 2 split to try and hit you". At the split, both Shards now start on either side of the Splitter's center (12 px left and right) and each flies straight at the player's position at that moment, so they converge on the player (was: 90 degrees left and right). The 12 px offset and "no player direction → the Splitter's own direction" are defaults chosen by Claude, confirmed by the architect. Ring spawn check every 15.0 s, first at 15.0 s (was 10.0 s) |
| v20 | 2026-12-10 | Architect: "the difficulty is a bit tough right now, make it so that it increases every 30 seconds". The difficulty step is now every 30 s (`level = floor(elapsed / 30)`, was 10 s); the × 0.9 interval and × 1.1 speed per step, the floor and the cap are unchanged, so the speed cap is reached at 300 s and the interval floor at 420 s. Confirmed the v18 split distance (400 px) and the v19 Shard offset (12 px) |
| v21 | 2026-12-11 | Clean-up for clarity (architect: "make the fixes"): added reference images (1, Reference images); updated status labels now that items 8-11 are built (2.8, 3.1, 3.2); use case diagram matches the built game (no menu, K switches skin); failure list in order F1-F9. No rule changes |

> This document is the **single source of truth** for every agent (Developer, Evaluator, Tester).
> Agents must read it before each task. If the code and this document disagree, the document wins
> until the human architect revises it.

---

## 1. Purpose

**Dodge Arena** is an original single-screen, top-down browser survival game written in
**TypeScript** with the **Phaser 3** game framework.

The player controls a character drawn from simple shapes. They **right-click** to move it and
press **Space** to blink (teleport). Projectiles fly in from the edges of the arena and **one hit ends the
game**. **Stun walls** keep appearing as a ring (cage) around the player and freeze them for a
moment if they touch it, which leaves them exposed. The goal is to **survive as long as possible**. The game gets harder over
time, and the best time is saved as a high score.

### Why this project
- It has a natural **class hierarchy** (Entity → Player / Hazard → Projectile / StunWall), which
  shows inheritance.
- Each mechanic (movement, blink, stun, spawning, difficulty, collision, score) splits cleanly into
  its own class, which shows the **Single Responsibility Principle**.
- The capabilities (updatable, collidable, movable, lethal, stunning) split into small
  interfaces, which shows the **Interface Segregation Principle**.

### References and inspiration
- Phaser 3 examples: https://phaser.io/examples
- Phaser 3 API docs: https://docs.phaser.io/api-documentation/api-documentation
- "Bullet-dodge" / survival arena genre: avoid projectiles to survive for the longest time.
- Click-to-move control scheme from top-down MOBA-style games (right-click sets a destination).
- Projectile variety (v12): League of Legends skills as idea references only (Nidalee, Nami, Ahri, Vel'Koz, Zoe); see 2.8.
- Ring-shaped stun cage: inspired by Veigar's "Event Horizon" in League of Legends (a ring that stuns
  whoever touches its edge). Only the mechanic is borrowed; shapes and art are our own.
- Vite + TypeScript: https://vite.dev/guide/
- Vitest: https://vitest.dev/

### Reference images (v21)
Screenshots of the built game during a stress test (dev-only P key: 100 projectiles of all six types, 61 fps).

**Binary skin:** the player is the `1` in the middle of the ring cage. Bolts are red `0`s, Lances orange rows of `1`s,
Waves pink bars, Crescents purple, Seeker stars gold and Splitters blue hexagons with `10`.

![Binary skin](images/binary-skin.png)

**Classic skin:** the game-over screen with the Restart button, the time of the run and the best time.

![Classic skin](images/classic-skin.png)

---

## 2. Design

### 2.1 Inputs
| Input | Effect |
|---|---|
| Right mouse button (click or hold) | Sets the player's move target to the cursor position. The browser context menu is disabled on the canvas. Only presses that start over the canvas count (v9): a press that starts in the bars beside the canvas never moves the player, even if it is then dragged onto the canvas. A hold that started on the canvas keeps working when dragged off it (toward the last position on the canvas) and through a restart, until the button is released anywhere. |
| K key | Switches the skin (v14, 2.9). |
| Space key | Blink (teleport) toward the current cursor position, up to 150 px (3 s cooldown). |
| Left click on the Restart button (Game Over screen) | Starts a new run (v11). |

While **stunned**, all movement and blink input is ignored.

### 2.2 Outputs
- A 1280×800 canvas, scaled down to fit the browser window while keeping its aspect ratio. It is
  never scaled above 1280×800: on larger windows it stays at that size, centered. It shows the arena, walls, player, and projectiles.
- A HUD with the survival time (seconds, 1 decimal), the high score, and the blink cooldown indicator.
- A Game Over screen with the final time, the high score, and a Restart button.
- The high score persisted in `localStorage` under the key `dodgeArena.highScore`.

### 2.3 Game rules (exact values)
| Rule | Value |
|---|---|
| Arena size | 1280 × 800 px, single screen, no camera scrolling. The canvas is scaled down to fit the window (Phaser `Scale.FIT`, centered, max size 1280 × 800, so no upscaling) |
| Player shape / radius | Circle, radius 14 px |
| Player speed | 320 px/s, straight line to target, stops when within 2 px of the target |
| Arena bounds | Player position is clamped inside the arena |
| Blink range / cooldown | Up to 150 px toward the cursor, instantaneous, 3.0 s cooldown |
| Stun walls | A ring (cage) spawned over time, centered on the player (see 2.4). No fixed walls |
| Stun on contact | Player is frozen in place where it touched the ring (no pushback) and loses its target, stunned 1.0 s. It may still overlap the ring; the immunity below and the ring being spent (2.4) let it walk out |
| Stun immunity | 1.5 s after a stun ends, walls cannot stun again (the player passes over them) |
| Blink details (v9) | If the cursor is within 150 px the player lands exactly on the cursor, otherwise 150 px toward it; the landing point is then clamped to the arena per axis (like movement). Ignored, with no cooldown used, while stunned, dead, on cooldown, or when the cursor is exactly on the player or not a finite number. A clamped blink still uses the cooldown. Until the game has received its first pointer event (move, button, wheel or touch) **over the canvas** since the page loaded (a click in the bars beside the canvas does not count), the cursor position is unknown and Space does nothing (no cooldown used); a restart does not reset this. One blink per key press (key repeat ignored, presses not buffered). The blink clears the move target (a held right button sets it again next frame). The cooldown ticks in `player.update`, also while stunned; with a 1e-9 s tolerance it is ready when 3.0 s have passed (the frame of the blink counts). A new run starts with the blink ready |
| Blink vs ring (v9) | Rings never block a blink. Only the landing spot counts: landing on the band of an armed, non-spent ring while not immune stuns through the normal frame step 3 (`resolveWallStun`). From the exact ring center a full blink lands on the band (150 px) and stuns; the player must first move more than 18 px toward the exit to land clear (more than 168 px from the center) |
| Blink vs projectiles (v9) | Projectiles between the start and the landing point do not hit. Step 6 is the normal swept check with `playerStart` = the position right after the blink, so a projectile overlapping the landing spot is a hit. No invulnerability after landing |
| Projectile shape / radius | Circle, radius 6 px |
| Projectile base speed | 180 px/s |
| Projectile spawn | Random point on the arena border (see "Projectile spawn details"), aimed at the player's position **at spawn time**, then straight line |
| Projectile vs walls | Projectiles pass over walls |
| Projectile cleanup | Destroyed once fully outside the arena (plus 20 px margin) |
| Projectile hit | Any player–projectile overlap = game over |
| Base spawn interval | 1000 ms; the first projectile spawns 1.0 s into the run. `Spawner.update(dt, intervalMs)` takes the interval in **ms**, keeps leftover time, and reports one spawn per call; GameScene calls it again with `dt = 0` until it returns false, so long frames don't lose spawns |
| Projectile spawn details | A uniformly random point anywhere along the arena's whole border (perimeter 2 × (1280 + 800) = 4160 px), so every spot on every side is equally likely; longer sides get proportionally more projectiles. One `rng()` value × perimeter, walked clockwise from the top-left corner. The projectile starts outside that point (2.8 Start position, v13). If the aim direction has zero length, aim at the arena center instead |
| Projectiles vs stun | Projectiles are lethal at all times, including while the player is stunned or immune (immunity only applies to walls) |
| Frame time cap | `dt` passed to core is capped at **0.05 s** (50 ms) in GameScene. Longer frames (tab switch, hitch) run as 0.05 s, so the game slows down instead of jumping |
| Difficulty step | Every 30 s (v20, architect; was 10 s): spawn interval × 0.9 (floor 250 ms), projectile speed × 1.1 (cap 2.5 × base) |
| Difficulty details (v8) | `elapsed` = seconds since the run started (`ScoreManager.time` since v10, reset on restart). `level = floor(elapsed / 30)` (v20; was `/ 10`) (with a 1e-9 s tolerance so 30.0 s counts as level 1). `spawnInterval = max(250, 1000 × 0.9^level)` ms; `speedMultiplier = min(2.5, 1.1^level)`. Level 0 for 0–30 s gives the base values; negative or NaN `elapsed` also counts as level 0. The speed cap is reached at level 10 (300 s, 450 px/s) and the interval floor at level 14 (420 s). A projectile's speed is fixed when it spawns; existing projectiles do not speed up. The new interval applies to the spawner's next check (leftover time is kept) |
| Spawner guard (v8) | `Spawner.update` treats any interval below 1 ms as 1 ms, so the `dt = 0` catch-up loop always ends: at most one spawn per 1 ms of accumulated time (50 per 0.05 s frame, plus any leftover from the previous interval). 0, negative and NaN intervals also count as 1 ms. Not reachable in normal play (floor 250 ms) |
| Score | Survival time in seconds |
| Score details (v10) | `time` = sum of capped `dt`, including the frame of the hit; it also drives difficulty. `high` is loaded once when the ScoreManager is created. `commit()` saves and returns true only if `time > high` (a new high score); it has an effect once per run. The stored text is `String(time)` (full precision). A missing, non-numeric, non-finite or negative stored value counts as 0. Closing or reloading the page mid-run does not save the time. If storage throws (e.g. blocked by the browser) the game keeps running; a failed save still keeps the new high for the rest of the page session (GameScene passes it to the next ScoreManager as the optional `sessionHigh`) |
| HUD (v10) | Text at the bottom: time at the bottom center, above the blink indicator (`Time 12.3`), high score bottom right (`Best 45.6`), both in seconds with 1 decimal, rounded down so every screen agrees. `Best` is the saved high score during a run (it does not count up live). Blink indicator at the bottom center: a bar that fills as the cooldown runs, with `Blink ready` when ready, otherwise the remaining seconds with 1 decimal, rounded up. Drawn above the entities at 50% opacity (text and bar), so a projectile underneath stays visible |
| Screens (v11) | The page opens straight into GameScene (MenuScene not built). **GameOverScene** is an overlay: GameScene is paused and stays visible, dimmed, behind `Game over`, the final time, the high score, and `New high score!` if it was beaten. A **Restart button** (v11) sits below the results, with a hover highlight and a hand cursor. A left press on the button starts a new run; presses anywhere else, other buttons and keys do not restart (a right press still held at the restart moves the player, 2.1). Presses in the first 0.3 s of the screen are ignored. One press restarts once. The new run starts from a clean state (time 0, blink ready, no projectiles or walls, player at the center, standing still unless the right button is held, 2.1) with the updated high score; the press itself does nothing else. The hand cursor is reset. Every scene builds its state in `create()` and removes its listeners on shutdown |

### 2.4 Player start and stun wall (ring cage) spawning (v7)
Stun walls are not placed by hand. They spawn on a timer, like projectiles, as a **ring (cage)
centered on the player's current position**. The player starts inside it with room to move, and is
stunned if they touch the ring while trying to get out.

| Rule | Value |
|---|---|
| Player start | Arena center (640, 400), at the start of every run |
| Wall shape | A ring: center point, radius **150 px** (to the middle of the band), band **8 px** wide (inner edge 146 px, outer edge 154 px). Drawn as an outline circle; the inside is open floor |
| Spawn check | Every 15.0 s; the first check is 15.0 s into the run (v19, architect; was 10.0 s) |
| Spawn position | Ring center = the player's center at the moment of the spawn. No `rng` is used. The ring stays where it spawned (it does not follow the player) |
| Clear space | The player's center can move up to 146 − 14 = **132 px** from the ring center before touching the band |
| Touch rule | The player touches the ring when their circle overlaps the band: `abs(distance(player, center) − 150) ≤ 14 + 4`. This works from inside and from outside |
| Arena edge | The ring may extend past the arena edge (it is not moved or skipped). The player is clamped to the arena, so the off-screen part can never be touched |
| Warning (arming) | For the first **0.3 s** after it spawns the ring is *arming*: it flashes quickly and **cannot stun**. After that it is armed and works as above. The warning counts toward the 4.0 s lifetime (armed for the last 3.7 s). At 320 px/s the player covers 96 px in 0.3 s, less than the 132 px clear space, so they can't leave the cage by walking during the warning (a blink can). The flash toggles every 0.06 s of the wall's `age` (about 3 blinks). `isArmed()` is `age >= 0.3`; floating-point sums of frame times may arm it one frame late (e.g. frame 19 instead of 18 at 60 fps), which is accepted. A new wall gets `wall.update(dt)` in the frame it spawns (3.5 step 4), so its `age` includes that frame; this is intended |
| Lifetime | Each wall disappears 4.0 s after it spawns |
| Once per wall | A wall can stun the player **only once**. After its stun it is *spent*: it stays visible until it expires but can't stun again, so the player can stand on it or walk over it freely |
| One at a time | At most **1** wall exists at once. At each spawn check, if a wall is still alive the spawn is skipped (returns null); a new wall can appear at the first check after the old one expires. With a 4 s lifetime and a 15 s check (v19), a wall is up for 4 s, then there are 11 s without one (e.g. up 15–19 s, next at 30 s) |
| Projectiles | Fly over walls (unchanged) |
| Difficulty | Wall spawning does not speed up |

### 2.5 Priorities (highest first)
1. **Correct collision.** A projectile must never pass through the player undetected.
2. **Responsive controls.** Right-click movement must react on the next frame.
3. **Stability.** No crashes, no freezes, and no unbounded growth in the number of objects.
4. **Fair difficulty.** The ramp respects its floor and cap, and the game stays playable at the cap.
5. **Visual polish.** Shapes, HUD, and stun/blink feedback. Comes last.

### 2.6 Failure conditions (must be avoided at all costs)
- **F1:** The game crashes, throws an uncaught error, or freezes.
- **F2:** Frame rate below ~50 fps with 100 active projectiles.
- **F3:** A projectile overlaps the player without ending the game (tunneling). The collision
  check must account for movement per frame: `sweptCircleCircle` takes the start and end
  positions of **both** the player and the projectile for the frame, and reports a hit if their
  closest distance at any time during the frame is ≤ the sum of the radii (6 + 14 = 20 px).
  Together with the 50 ms frame cap this holds even at the 2.5× speed cap (450 px/s → 22.5 px/frame). Hits are checked
  before off-screen projectiles are removed (v9, 3.5 steps 5-6), so a projectile about to be removed can still hit.
- **F4:** Stun-lock. The player is stunned again immediately after a stun ends.
- **F5:** Unbounded objects. Projectiles that leave the arena, or stun walls past their lifetime, are not destroyed.
- **F6:** The player leaves the arena bounds.
- **F7:** Core game logic depends on Phaser (it would then be untestable). See 2.7.
- **F8:** (v12) A projectile stops moving, or disappears inside the arena instead of flying all the way out (2.8; a Splitter turning into Shards is fine).
- **F9:** (v13) The game feels like a waiting game: the pace limits in 2.8 are broken.

### 2.7 Architecture rule
- `src/core/` contains **pure TypeScript** game logic with **no Phaser imports**. Everything
  there is unit-tested with Vitest.
- `src/game/` contains Phaser scenes and adapters that read input, call the core classes, and
  draw the results.
- Time is passed in explicitly (`dt` in seconds). Core classes never read the clock themselves.
- Randomness is passed in (`rng: () => number`) so it can be tested with fixed values.

### 2.8 Projectile types (v12; all six built in items 8-10)
**Goal.** More kinds of projectiles to dodge, so the game is harder and less predictable. Everything
else works as before: controls, stun ring, blink, score, spawn timing and the difficulty ramp.

**What the architect asked for**
1. Projectiles have different lengths and sizes. League of Legends is the reference for skills that are fun to dodge.
2. Touching any of them does what it does today: one hit ends the run.
3. They must not just sit in the middle of the map and disappear: they fly all the way across the map.
4. Unique skills come first. No two types share a shape or an ability, and nothing is copied from League:
   names, art and numbers are our own.
5. No type is special or boss-like: each is just one of the projectiles that can be launched, from the start of the run.

**The types.** Speed is relative to the base speed (180 px/s, with the normal difficulty multiplier).

| Type | Shape and size | What makes it unique | Speed | League inspiration (idea only) |
|---|---|---|---|---|
| **Bolt** | Small circle, radius 6 | Plain straight shot (the existing projectile) | 1.0x | Basic skillshot |
| **Lance** | Long and thin: 100 long, 10 thick, points along its path | Fast; sidestep it | 1.5x | Nidalee's spear |
| **Wave** | Wide bar across its path: 160 wide, 16 thick | Very wide; go around it or blink through it | 1.2x | Nami's tidal wave |
| **Crescent** | Crescent, hit circle radius 18 (v16, was 14) | Comes back: crosses the map, turns around at the far edge and crosses back | 1.1x | Ahri's orb |
| **Splitter** | Hexagon, hit circle radius 12 | After flying a set distance (400 px, v18) it splits into two Shards (triangles, hit circle radius 6) that both fly at the player (v19) | 1.0x (Shards 1.2x) | Vel'Koz's splitting shot |
| **Seeker star** | Four-point star, hit circle radius 9 | Changes direction once, halfway, toward where the player is then | 1.0x | Zoe's star |

**Picking a type.** Every spawn picks one of the six launchable types (Shards only come from a Splitter) at random,
all equally likely, from the first projectile of the run. One `rng()` value picks the type, then one picks the border
point. The spawn timing is unchanged: one projectile per spawn, whatever its type. P bursts use the same rules.

**Start position (v13).** The border point is picked as before (2.3), then the projectile's center is moved straight
outward from that side until its whole shape, *in the direction it flies*, just touches that side from outside (so a Lance flying along
a side starts about 5 px out, and one flying straight in starts 50 px out). It is aimed at the player from that final
start position; since aim and offset depend on each other, iterate until they agree (within 0.01 px; a bounded number of steps). This applies to
every type, replaces "starts exactly on the edge" in 2.3, and Shards are not affected.

**Pace (v13): not a waiting game.** The player should always have something to react to.
- No type is slower than 1.0x the base speed.
- From the first projectile's arrival until the run ends, there are never more than 2.0 s in a row with no projectile overlapping the arena
  (measured in simulation at 0-60 s and at the cap (v20: both the speed cap at 300 s and the interval floor at 420 s), with the player standing still at the center, edges, corners and random places; V19).
- Every projectile starts entering the arena within 1.0 s of spawning (with a player who stands still).

**Path rule.** Every projectile keeps flying until it leaves the arena. There is no range limit and no fading.

| Type | Path |
|---|---|
| Bolt, Lance, Wave | Straight across the map and out the other side |
| Crescent | Straight across until its center passes the far arena edge, then turns around once and flies toward a point on its starting side, 200 px along from where it started (the direction with more room; clamped to that side), and leaves there |
| Splitter | Splits once, after flying 400 px from its start (v18; was 250 px after passing the aim point), and is replaced by its two Shards, which fly straight until they leave the arena. If it leaves the arena first, it does not split |
| Seeker star | Halfway to the aim point it turns once toward the player's current position, then flies straight across and out. If the player is closer than 120 px at that moment it does not turn |

**Turn details (v15).**
- *Crescent:* "past the far arena edge" means its center is outside the arena after having been inside it, on whichever side it
  leaves by. It then aims once at the return point (Path table), does not depend on the player, and keeps its speed.
  It must not be removed before it turns, and it is removed normally after the return trip.
- *Seeker star:* it turns once it has flown half the distance from its start to its aim point. It decides only once: if the
  player is closer than 120 px then, it never turns (exactly 120 px turns). The player position is passed in through `IRetargeting`.
  Its aim point is given at creation (`create(type, position, direction, speed, aimPoint?)`; the Spawner passes its
  target, or the arena center when the target gives no direction).
- *Crescent edge cases (v16):* its starting side is the side its start position is outside of; at the exact middle of a
  side it goes toward the larger coordinate; one created inside the arena (tests only) uses the nearest side; one whose
  center never gets inside never turns and is removed normally. Crossing a corner of the arena within one frame counts as having been inside.
- *Hits after a turn (v16):* each projectile records `lastMove`, its straight move in the last frame, and the hit check
  uses it (not `velocity × dt`, which is wrong in the frame it turns).

- A projectile is always moving. It never stops, waits or disappears inside the arena (F8). The only change inside
  the arena is a Splitter being replaced by its Shards.
- A projectile is removed as before, once it is *fully* outside plus 20 px (its farthest point from its center
  counts, not just the center). The Crescent's turn is checked before removal.
- Speed is fixed at spawn (Shards use their Splitter's multiplier). Turns and splits happen at the end of the
  frame that reaches the limit, so every frame's movement stays a straight line.

**Split details (v17, distance v18).**
- The Splitter adds up how far it has flown. Once that reaches 400 px (v18; it no longer depends on the aim point or the player),
  it splits at the end of that frame, but only if its center is inside the arena then (otherwise it never splits and is removed normally).
- It is replaced by two Shards. **v19:** both try to hit the player. They start 12 px to the left and 12 px to the right of
  the Splitter's center (sideways to the direction from the split point to the player), and each one aims straight at the
  player's position at that moment, so they converge on where the player was. If the player is exactly at the split point
  (or within 12 px of it), each Shard keeps the Splitter's own direction instead. (v17-v18: they started at the center and flew
  90 degrees left and right of the Splitter's direction.) They fly
  at 1.2 × base speed × the Splitter's difficulty multiplier (fixed at its spawn). Shards never split or turn, and fly straight until removed.
- The split happens after the hit check of that frame (3.5 step 6b), so the Splitter's own move is checked first.
  New Shards have no `lastMove` yet; they are hit-checked from the next frame on.
- Every projectile class sets its own `kind`; a test checks that every launchable type and the Shard have a different `kind`.

**Hit shapes.** Bolt, Crescent, Splitter, Shard and Seeker star are circles. Lance and Wave are *capsules* (a line
with rounded ends; the sizes above are the full size including the ends). Hits use the swept check of F3,
extended to capsules: the player's movement relative to the projectile is a line, and it is a hit if that line comes
within `player radius + capsule radius` of the capsule's line. Drawn shapes must match hit shapes closely; a drawn
shape may extend at most 2 px past its hit shape.

**Priorities for this phase:** 1. correct hits for every shape, 2. unique and readable shapes, 3. fairness, 4. looks.

### 2.9 Skins (v14, item 11)
A skin changes **only how the game looks**. Rules, sizes, hits, timing and input (apart from the K key) are identical in every skin.

| Rule | Value |
|---|---|
| Skins | **Classic** (the existing look, unchanged) and **Binary** (1 and 0 design) |
| Choosing | **K** switches skin at any time, including on the game-over screen and while stunned; one switch per press (key repeat ignored). It takes effect at once and never affects the run. A small `K: skin` hint is in the top right corner at 50% opacity; on the game-over screen it is drawn above the dark overlay at full opacity (architect) |
| First start / saving | Binary on the first visit. The choice is saved in `localStorage` under `dodgeArena.skin` (`classic` or `binary`); a missing or unknown value means Binary; storage errors never stop the game |
| Binary background | Near-black arena with faint columns of slowly drifting 0s and 1s, dim enough that they can't be mistaken for anything dangerous (opacity at most 15%) |
| Binary player | A bright white-green `1` inside a circle outline that matches the hit circle; while stunned it shows `0` and changes color; immunity has its own look |
| Binary projectiles | Made of 0s and 1s inside an outline that matches the hit shape (at most 2 px past it, 2.8). Each type keeps its own shape, color and digit pattern: Bolt is one `0`, Lance is a row of `1`s along its path, Wave is a bar of mixed `0`/`1` across it |
| Crescent and Seeker star (v15) | Classic: a crescent with its own color, and a four-point star with its own color. Binary: the Crescent is an arc of alternating `0`/`1`, the Seeker star is a `1` inside a four-point star outline. Both have colors no other type uses, rotate to show their direction, and the Seeker star looks different (dimmer trail or outline) after its turn decision. Shapes match the hit circle as 2.8 requires. A faint ring shows each full hit circle. **v16 (architect):** the Crescent is drawn clearly larger than the player circle and its crescent shape is thick (filling most of its hit circle), not a thin sliver; the Binary skin is liked |
| Splitter and Shard (v17) | Classic: an orange hexagon (one flat side forward) and small orange-yellow triangles pointing the way they fly. Binary: the Splitter is a hexagon outline with `10` inside, each Shard a small triangle outline with a tiny `1`. Colors no other type uses (and not close to the ring's yellows), rotate to show direction, at most 2 px past the hit circle, with the faint hit-circle ring like the other circle types |
| Binary ring | The band made of alternating 1s and 0s on a thin outline; arming, armed and spent look clearly different and the warning blink (2.4) is kept |
| Binary HUD / Game over | Monospace, green; blink bar made of 0s that become 1s as it fills; same texts, positions and 50% HUD opacity; Restart button styled to match |
| Readability | Danger must stand out: projectiles are brighter than the background and colored differently from the player. Drifting background digits never share projectile colors |
| Performance | 100 mixed projectiles still at 50 fps or more (F2). Digits are pre-rendered or pooled, with nothing created per frame; switching skins many times leaks nothing |
| Classes | `ISkin` is a small game-layer interface; `ClassicSkin` and `BinarySkin` implement it, `SkinManager` holds and saves the choice (through `IStorage`). `Renderer`, `HUD` and `GameOverScene` draw through the skin. Adding a skin must not require editing the other skins. `src/core` gets no skin code |

---

## 3. Class design

### 3.1 Interfaces (`src/core/interfaces.ts`): Interface Segregation
Each interface describes **one capability**. A class implements only the ones it needs.

```ts
export interface Vec2 { x: number; y: number; }

export type Bounds =
  | { kind: 'circle'; x: number; y: number; r: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number }
  | { kind: 'ring'; x: number; y: number; r: number; thickness: number }; // v7: r = middle of the band

export interface IUpdatable { update(dt: number): void; }          // dt in seconds
export interface ICollidable { getBounds(): Bounds; }
export interface IMovable { setTarget(p: Vec2): void; stop(): void; }
export interface ILethal { readonly lethal: true; }                // touching it ends the game
export interface IStunning { readonly stunDuration: number; }      // seconds
export interface IStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; } // v10
```

Added in v12, built in items 9-10 (small interfaces, so a type implements only what it needs):
```ts
// Bounds (built in item 8): { kind: 'capsule'; ax: number; ay: number; bx: number; by: number; r: number }
export interface ISplitting { takeChildren(playerPos: Vec2): Projectile[]; } // Splitter only (playerPos added in v19)
export interface IRetargeting { retarget(playerPos: Vec2): void; } // Seeker star only
```

### 3.2 Classes: Single Responsibility
| Class | File | Responsibility (one only) |
|---|---|---|
| `Entity` (abstract) | core/Entity.ts | Holds a unique `id` and a `position` |
| `Player` | core/Player.ts | Holds the player's state (alive, stunned, position, target) and delegates to its components |
| `Hazard` (abstract) | core/Hazard.ts | Base class for things that harm the player |
| `Projectile` | core/Projectile.ts | Moves in a straight line with a fixed velocity |
| `StunWall` | core/StunWall.ts | A static ring (cage) that stuns and expires after its lifetime (v7; was a square) |
| `MovementController` | core/MovementController.ts | Computes the next position toward a target at a given speed |
| `BlinkAbility` | core/BlinkAbility.ts | Tracks the blink cooldown and computes the landing point (before arena clamp) |
| `StunStatus` | core/StunStatus.ts | Tracks the stun timer and the immunity timer |
| `Lance` / `Wave` / `Crescent` / `Splitter` / `Shard` / `SeekerStar` (v12; all built) | core/projectiles/*.ts | Each holds only its own shape and behavior and extends `Projectile` (movement, removal). `Projectile` itself is the Bolt |
| `ProjectileFactory` (v12) | core/ProjectileFactory.ts | Picks a type at random (equal chances) and creates it. `Spawner` keeps the timing and border point, and gets the factory injected |
| `Spawner` | core/Spawner.ts | Decides when to spawn a projectile, picks a border point, and finds the start position and aim direction (2.8). The factory applies the speed and shape |
| `capFrameDt` (function) | core/frameTime.ts | Frame step 0: `min(deltaMs / 1000, 0.05)`, 0 for NaN or negative |
| `moveProjectiles` (function) | core/projectileSteps.ts | Frame step 5: moves projectiles |
| `retargetProjectiles` (function, v16) | core/projectileSteps.ts | Frame step 5b: calls `retarget(playerPos)` on every projectile that implements `IRetargeting` |
| `splitProjectiles` (function, v17) | core/projectileSteps.ts | Frame step 6b: replaces each Splitter that is due with its Shards, aimed at the given player position (v19) |
| `removeOutsideProjectiles` (function) | core/projectileSteps.ts | End of frame step 6: returns the projectiles still inside the arena + margin |
| `resolveProjectileHit` (function) | core/projectileSteps.ts | Frame step 6: swept player-vs-projectile check; on a hit sets `player.alive = false` and returns the projectile |
| `resolveWallStun` (function) | core/wallStun.ts | Frame step 3: finds the first armed, non-spent wall touching a stunnable player, stuns the player, and marks that wall spent |
| `WallSpawner` | core/WallSpawner.ts | Decides when to spawn a stun wall (ring) and creates it centered on the player (2.4) |
| `DifficultyManager` | core/DifficultyManager.ts | Turns elapsed time into a spawn interval and a speed multiplier (pure, no state; see 2.3 Difficulty details) |
| `CollisionSystem` | core/CollisionSystem.ts | Geometry tests (circle–circle, circle–rect, circle–ring, swept) and reporting of hits |
| `ScoreManager` | core/ScoreManager.ts | Tracks survival time and loads/saves the high score through an injected `IStorage` |
| `InputHandler` | game/InputHandler.ts | Converts Phaser pointer/keyboard events into `move(target)` and `blink(cursor)` commands |
| `ISkin` / `ClassicSkin` / `BinarySkin` (v14) | game/skins/*.ts | How things look in one skin (colors, shapes, text style) |
| `SkinManager` (v14) | game/skins/SkinManager.ts | Which skin is active; switches, loads and saves the choice |
| `Renderer` | game/Renderer.ts | Draws the entities as shapes |
| `DebugTools` | game/DebugTools.ts | Dev builds only (`import.meta.env.DEV`): FPS counter text in the bottom-left corner (from `game.loop.actualFps`, refreshed every 0.25 s) and the **P** key, which asks GameScene to spawn 100 projectiles at once through the normal `Spawner.spawn` with the current speed (one burst per key press; held-key repeats ignored). Burst projectiles aim at the player like normal spawns and do not change the Spawner timer. Presses during the game-over screen are discarded (only the effect matters: they never spawn anything). The FPS refresh uses real (uncapped) frame time. Created by GameScene only in dev builds, so production builds have neither |
| `HUD` | game/HUD.ts | Draws the time, the high score, and the blink cooldown |
| `formatTime` / `formatCooldown` (functions) | core/format.ts | Seconds to 1-decimal text: time rounds down, cooldown rounds up (with a 1e-9 tolerance for float sums) |
| `BrowserStorage` | game/BrowserStorage.ts | `IStorage` over `localStorage` (looked up on each call, so a blocked `localStorage` throws inside the call ScoreManager guards) |
| `PointerState` | game/PointerState.ts | The page-wide "cursor known" and "right hold" flags, and which presses count as left or right (2.1, 2.3). Game and GameOver scenes each attach it, so no press or release is missed between scenes; listeners are removed on scene shutdown. `InputHandler` reads it |
| `MenuScene` / `GameScene` / `GameOverScene` | game/scenes/*.ts | Scene flow and the wiring of core objects to Phaser. The browser context menu is disabled once per page load |

### 3.3 Class diagram

```mermaid
classDiagram
    class IUpdatable { <<interface>> +update(dt) }
    class ICollidable { <<interface>> +getBounds() Bounds }
    class IMovable { <<interface>> +setTarget(p) +stop() }
    class ILethal { <<interface>> +lethal: true }
    class IStunning { <<interface>> +stunDuration: number }

    class Entity { <<abstract>> +id: number +position: Vec2 }
    class Player { +radius +alive +setTarget(p) +stop() +blink(cursor) bool +blinkRemaining() +applyStun(wall) bool +update(dt) +getBounds() }
    class Hazard { <<abstract>> +getBounds() }
    class ProjectileFactory { +pick(rng) ProjectileType +create(type, position, direction, speed, aimPoint?) Projectile }
    class Projectile { +velocity: Vec2 +radius +reach +update(dt) +isOutside(arena) }
    class StunWall { +radius +thickness +stunDuration +armTime +age +remaining +spent +isArmed() +update(dt) +isExpired() +markSpent() +getBounds() RingBounds }

    class MovementController { +speed +step(from, target, dt) Vec2 }
    class BlinkAbility { +range +cooldown +remaining +canBlink() +use(from, cursor) Vec2 | null +update(dt) }
    class StunStatus { +isStunned() +isImmune() +stun(duration) +update(dt) }
    class Spawner { +update(dt, interval) bool +spawn(target, speed, rng) Projectile }
    class WallSpawner { +update(dt) bool +spawn(playerPos, walls) StunWall | null }
    class DifficultyManager { +spawnInterval(elapsed) +speedMultiplier(elapsed) }
    class CollisionSystem { +circleCircle(a,b) +circleRect(c,r) +circleRing(c,ring) +sweptCircleCircle(aStart, aEnd, bStart, bEnd, rSum) bool }
    class ScoreManager { +time +high +update(dt) +commit() bool }
    class BrowserStorage { +getItem(key) +setItem(key, value) }
    IStorage <|.. BrowserStorage
    class IStorage { <<interface>> +getItem(key) string | null +setItem(key, value) }
    IUpdatable <|.. ScoreManager
    ScoreManager --> IStorage

    Entity <|-- Player
    Entity <|-- Hazard
    Hazard <|-- Projectile
    Projectile <|-- Lance
    Projectile <|-- Wave
    Projectile <|-- Crescent
    Projectile <|-- Splitter
    Projectile <|-- Shard
    Projectile <|-- SeekerStar
    ISplitting <|.. Splitter
    IRetargeting <|.. SeekerStar
    Spawner --> ProjectileFactory
    Hazard <|-- StunWall
    IUpdatable <|.. Player
    ICollidable <|.. Player
    IMovable <|.. Player
    ICollidable <|.. Hazard
    IUpdatable <|.. Projectile
    ILethal <|.. Projectile
    IStunning <|.. StunWall
    IUpdatable <|.. StunWall
    Player *-- MovementController
    Player *-- BlinkAbility
    Player *-- StunStatus
```

### 3.4 Use cases

```mermaid
flowchart LR
    U((Player / User))
    U --> UC1[Open page → run starts]
    U --> UC2[Right-click to move]
    U --> UC3[Blink with Space]
    U --> UC4[Restart after Game Over]
    U --> UC11[Switch skin with K]
    UC2 --> UC5[Touch stun wall → stunned]
    UC3 --> UC5
    S((Game system)) --> UC6[Spawn projectiles]
    S --> UC10[Spawn stun walls around player]
    S --> UC7[Increase difficulty]
    S --> UC8[Detect hit → Game Over]
    S --> UC9[Save high score]
```

### 3.5 Frame update order (GameScene.update)
0. `dt = min(delta / 1000, 0.05)` (frame time cap, 2.3).
1. Read input → `player.setTarget`, then, if Space was pressed, `player.blink(cursor)` (ignored in the cases listed in 2.3). `playerStart` (used by step 6) is the position **after** the blink.
2. `player.update(dt)`: stun timers and blink cooldown, then movement, then clamp to arena.
3. `resolveWallStun(player, walls, collision)`: check player vs walls that are armed and not spent → if the player is not stunned or immune, `player.applyStun(wall)`;
   if that returns true, `wall.markSpent()`.
4. `score.update(dt)`; `difficulty.spawnInterval(score.time)` and `difficulty.speedMultiplier(score.time)` → `spawner.update(dt, interval)` → spawn projectiles if due at `PROJECTILE.baseSpeed × multiplier` (dev builds: a pending P burst of 100 is spawned here too).
   `wallSpawner.update` → if due, `wallSpawner.spawn(player.position, walls)` (a ring centered on the player, or null while one is alive). `wall.update(dt)` for each
   wall; remove expired walls.
5. `moveProjectiles(projectiles, dt)`: move each projectile (nothing is removed yet); each records its `lastMove`.
   5b (v16). `retargetProjectiles(projectiles, player.position)`: the Seeker star's one turn decision, using the player's position after this frame's movement.
6. `resolveProjectileHit(player, playerStart, projectiles, dt, collision)`: swept check of player vs projectiles (start and end of this frame for both) → on hit: the player
   dies: `score.commit()`, pause GameScene and launch GameOverScene (2.3 Screens); the frame is still drawn.
   6b (v17). `splitProjectiles(projectiles, arena, player.position)` (player position added in v19): each Splitter due to split (Split details, 2.8) is replaced by its two Shards (`ISplitting.takeChildren(playerPos)`).
   After the check (hit or not) and the split: `removeOutsideProjectiles(projectiles, arena)` keeps only those inside the arena + margin (F5).
7. `renderer.draw()`, `hud.draw()`.

---

## 4. Methods of execution and validation: programmer in the loop

### 4.1 Pipeline

```
          ┌──────────────────────── FAIL ───────────────────────┐
          ▼                                                     │
Human assigns task ─► Developer ─► Evaluator ◄──► Tester ─► Human review ─► git commit
                          ▲            │ FAIL                    │
                          └────────────┘                         └─► revise this doc if a gap is found
```

1. The **human architect** picks one feature from Section 5 and assigns it.
2. The **Developer** states its plan, implements the feature and its tests, and writes a report.
3. The **Evaluator** checks the change against this document. FAIL → back to the Developer.
4. The **Tester** builds, runs the tests, and checks the validation criteria. FAIL → back to the Developer.
5. The **human** plays the game, takes screenshots, commits, and updates this document if
   the work showed missing or wrong design decisions.

Each agent writes its report to `logs/NN-<feature>-<agent>.md`
(for example `logs/03-movement-evaluator.md`).

**Programmer in the loop for projectile types (v12).** Items 8-10 are built one at a time. After each one the
architect plays the game before the next starts, and answers: Is every type easy to recognize? Can each be dodged
by walking, or by blinking? Does each feel different? Does any sit still or vanish inside the map?
Changes go into this document first, then back to the Developer. The automated checks are V15-V17 and V19; the human check is V18.

### 4.2 Agent specifications
The agents are defined in `.claude/agents/`. Each has **one responsibility** and **only the tools
that responsibility needs**. This is SRP and ISP applied to the agents themselves.

| Agent | Responsibility | Tools | May edit source code? | Output |
|---|---|---|---|---|
| **developer** | Implement exactly one feature or class as specified here, with its unit tests | Read, Write, Edit, Glob, Grep, Bash | Yes | Plan, changed files mapped to doc sections, log file |
| **evaluator** | Verify the code matches this document: SRP, ISP, UML signatures, rules in 2.3, failure conditions in 2.6, architecture rule 2.7, and that it does not feel like a waiting game (2.8 Pace, V19) | Read, Glob, Grep, Bash (read-only commands, plus scratch simulations in the system temp folder) | No (only its log file) | PASS/FAIL with file:line reasons |
| **tester** | Build, run the unit tests, and check every validation criterion in 4.3 that applies to the feature | Read, Glob, Grep, Bash | No (only its log file) | PASS/FAIL per criterion, bug list |

### 4.3 Validation criteria
| ID | Criterion | How it is checked |
|---|---|---|
| V1 | `npm run build` succeeds with zero TypeScript errors | Tester |
| V2 | `npm test` passes, and every `src/core` class has tests | Tester |
| V3 | No file in `src/core` imports `phaser` | Evaluator (`grep`) |
| V4 | Movement: reaches the target at 320 px/s and stops within 2 px | Unit test |
| V5 | Blink: lands on the cursor or 150 px toward it, then blocked for 3 s; arena, ring and projectile rules from 2.3 (v9) | Unit test |
| V6 | Stun: 1.0 s stun, frozen in place (position unchanged by the stun), 1.5 s immunity, each wall stuns at most once, no stun-lock (F4) | Unit test |
| V7 | Projectiles are removed outside the arena + 20 px, and walls are removed after 4 s (F5) | Unit test |
| V13 | Wall spawning: every 15 s (v19), a ring centered on the player's position (radius 150, band 8), only one wall at a time; no stun during the 0.3 s warning; touching the band from inside or outside stuns, the open inside does not (2.4) | Unit test |
| V14 | F2: with 100 projectiles on screen the game stays at ≥ ~50 fps. Dev builds only: pressing **P** spawns 100 projectiles at once, and an FPS counter is shown in a corner (both hidden in production builds, `import.meta.env.DEV`) | Human, using the debug key; the result is written in the tester log. Item 5: architect reports the fps with a P burst is fine. 2026-12-03: architect reports the frame rate is good in the finished game (no number given) |
| V8 | A fast projectile cannot tunnel through the player (F3) | Unit test with a swept check |
| V9 | Difficulty: base values for 0–30 s, × 0.9 / × 1.1 per 30 s step (v20), interval floor 250 ms, speed cap 2.5×, existing projectiles keep their speed; Spawner guard for tiny intervals (2.3) | Unit test |
| V10 | High score persists through the `IStorage` mock and in the browser | Unit test + manual |
| V11 | The player stays inside the arena (F6) | Unit test |
| V12 | Manual play-through: all controls work, game over works, restart works | Human. 2026-12-03: architect reports the Restart button works and the game works fine |
| V15 | Every type has its own shape, size, speed and ability from 2.8; all types are equally likely from the first spawn, checked with a fixed `rng` | Unit test |
| V16 | Paths: never stationary, every type follows its 2.8 path all the way out, none disappears inside the arena, all are eventually removed, only when fully outside (F5, F8) | Unit test + long simulation |
| V17 | Every shape kills on touch (also while stunned or immune) and never misses or falsely hits, compared with a brute-force check (F3) | Unit test + simulation |
| V19 | Pace: the limits in 2.8 hold, shown by a simulation of several runs (0-60 s and at the cap) and by the type speeds | Evaluator (simulation) and unit test for the speeds; the feel itself is confirmed by the human in V18 |
| V20 | Skins: K switches and saves, bad or blocked storage is safe, gameplay is identical in both, Classic looks as before | Unit test (SkinManager) + browser; looks and readability confirmed by the human |
| V18 | Each type is recognizable, dodgeable and fun; frame rate still good with a P burst of mixed types (F2) | Human, after each of items 8-10 |

---

## 5. Feature backlog (implementation order)
1. Project setup: Vite + TypeScript + Phaser + Vitest, empty arena scene.
2. `Entity`, interfaces, `MovementController`, `Player` + right-click movement.
3. `StunWall`, `WallSpawner`, `StunStatus`, wall collision and stun.
4. `Projectile`, `Spawner`, `CollisionSystem`, game over.
5. `DifficultyManager`, plus the dev-only F2 stress tools (V14: **P** spawns 100 projectiles, FPS counter).
6. `BlinkAbility` (teleport, v9; was `DashAbility`).
7. `ScoreManager`, `HUD`, Menu and Game Over scenes.
8. (v12) Base for projectile types: capsule hits, `ProjectileFactory`; Bolt, Lance and Wave (until items 9-10 the factory picks only among the types built so far).
9. (v12) Crescent and Seeker star.
10. (v12) Splitter and Shard. Also (v17, from the item 9 reviews): a test that every type has its own `kind`, and a brute-force hit test that covers turn and split frames.
11. (v14) Skins: Classic and Binary (built before 9-10; those items then add their drawings to both skins).

## 6. Open questions (to be resolved in later revisions)
- Should a held right button keep updating the target? (v1: **yes**.)
- After items 8-10: revisit the 10 s wall spawn check from v4 and the spawn interval (more types may make the late game too hard). (v19, architect: ring check is now 15 s. v20, architect: the difficulty now steps every 30 s instead of 10 s, so the spawn interval shrinks three times slower.)
- v12: are equal chances for all types from the start fair, or too hard early on? (v17, architect: equal chances are ok for now.)
- `CollisionSystem.circleRect` is unused since v7 (no rect hazards). Keep it for future hazard types or drop it.
- Not built, by decision of the architect: MenuScene. `MenuScene` in 3.2 and "Menu" in section 5 item 7 do not apply; the page opens straight into a run.
