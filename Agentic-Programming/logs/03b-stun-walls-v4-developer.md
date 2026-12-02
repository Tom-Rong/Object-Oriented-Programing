# 03b — Stun walls v4 update (Developer)

## Task
Apply the DEVELOPMENT_DOC.md v4 changes to backlog item 3 (stun walls), which was already implemented and passed under v3:
1. **One wall at a time** (doc 2.4 "One at a time", V13): the cap goes from 4 to 1. When a wall is alive, the spawn is skipped before any `rng` call.
2. **Spawn check every 10.0 s, first check at 10.0 s** (doc 2.4 "Spawn check", V13). This was 3.0 s.
3. **No pushback** (scope change from the coordinator mid-task; doc 2.3 "Stun on contact", V6, v4 row): the player is frozen where it touched the wall and loses its target. It is stunned for 1.0 s and then immune for 1.5 s, which lets it walk off a wall it overlaps.

Doc sections covered: v4 row, 2.3 (Stun on contact, Stun immunity), 2.4, 2.6 F4/F5/F6, 3.5 steps 2–4, 4.3 V6/V7/V11/V13, 6 (last item: the 10 s value is temporary).

## Files changed
| File | Doc section | Change |
|---|---|---|
| `src/core/config.ts` | 2.3, 2.4 | `WALL.spawnInterval` 3.0 → **10.0**, `WALL.max` 4 → **1**. Removed `STUN.pushback`, so `STUN` is now `{ duration: 1.0, immunity: 1.5 }`. |
| `src/core/WallSpawner.ts` | 2.4 | Only the doc comment changed. The logic already skipped before any rng call when `live.length >= maxWalls`. The interval and cap still come from constructor parameters that default to `WALL.*`, so 1 and 10 are not written into the logic. |
| `src/core/Player.ts` | 2.3, 3.2 | `applyStun(wall)` now stops the player, clears its target and starts the stun. It no longer moves the player. Removed the `pushback` and `collision` constructor parameters, the `pushDirection` helper, and the `CollisionSystem`/`STUN` imports. Dropped the `from` parameter because nothing uses it now (the dash in item 6 computes its own stop point). |
| `src/game/scenes/GameScene.ts` | 3.5 steps 2–3 | Removed the `from` capture and now calls `player.applyStun(hit)`. Updated the comment. |

## Tests added / updated
- `tests/config.test.ts`: asserts `STUN = { duration: 1.0, immunity: 1.5 }` with no `pushback` key, and `WALL = { size 32, spawnInterval 10.0, spawnDistance 120, maxRetries 8, lifetime 8.0, max 1 }`.
- `tests/WallSpawner.test.ts` (31 tests):
  - Defaults are 10.0 s, 120 px, 32 px, max 1 and 8 retries.
  - **Timing:**
    - Due at exactly 10.0 s and not at 9.9 s.
    - Not due at the old 3/6/9 s times.
    - At 60 fps it fires at 10, 20, …, 60 s (6 times in 60 s).
    - A long frame catches up one check per frame.
    - The interval is configurable.
  - **One at a time:**
    - Skips with one live wall and makes 0 rng calls (a scripted rng throws if called).
    - Skips even when the live wall is far away.
    - A wall with 1 ms left still blocks the spawn.
    - Spawns when there are no walls.
    - An expired wall that is still in the list does not count.
    - The cap is configurable (with cap 4: spawns when 3 exist, skips when 4 exist, 0 rng calls).
  - **Timeline** (60 fps simulation of 3.5 step 4):
    - First wall at 10 s. It is up from 10.1 s to 17.9 s and gone at 18.1 s. No wall at 19.9 s (the 2 s gap). The next wall comes at 20 s, then 30 s. About 17 s of wall-up time in 31 s.
    - With the default values a check never finds a live wall (120 s, 12 spawns, 0 skips).
    - A check while a wall is alive is skipped, and the next wall comes at the first check after expiry. A wall with a 25 s lifetime gives spawns at [10, 40] and skips at [20, 30, 50, 60].
    - The wall count is never above 1 in any simulation.
  - **Kept:** 120 px ring, about 83 px of clear space, fully inside the arena, edge/corner retries, 9 rng calls then skip, no 10th angle.
  - **No-overlap tests:** kept, but they now use a spawner configured with cap 4. With cap 1 a live wall always triggers the skip first.
  - **Long seeded run** (600 s, player moved through corners and edges): 60 checks, more than 45 spawns, no live wall at any spawn, max 1 wall at once, every wall 120 px away and fully inside.
- `tests/PlayerStun.test.ts` (14 tests, rewritten for v4):
  - **V6:**
    - `applyStun` leaves the position exactly unchanged, clears the target and starts the stun. This is checked on every face, near a corner, while overlapping, and with the player's center inside the wall.
    - The `frame()` helper asserts that position is unchanged on every stun in every loop test.
    - The player cannot move for the 1.0 s stun even with move input every frame, and moves again afterwards.
    - The stun uses the wall's `stunDuration`.
    - A second stun is refused while stunned or immune.
    - Walking into a wall: the stun happens on first contact and the player stays where it touched (still overlapping) for the whole stun.
    - The player **walks off an overlapping wall during immunity with 0 stuns**.
    - An immune player passes over a wall, and **touching a wall after immunity ends stuns again**.
  - **F4:** standing still on a wall gives a 1.0 s stun with at least 1.5 s free between stuns and the position never changes. A second test re-targets into the wall every frame and still gets at least 1.5 s between stuns.
  - **V11:**
    - A stun at the left edge and at all 4 corners leaves the player in place and inside the arena.
    - A 600 s fuzz with real v4 spawning, random targets and stuns never leaves the arena. The wall count stays at or below `WALL.max`, and stuns > 0.
  - **V7:** a 60 s run gives 6 spawns (10…60 s). No wall is older than 8 s, there are no walls during the 8–10 s gap after each spawn, and at 60 s only the newest wall remains.
  - Removed: the 10 px pushback tests, the push-direction tests (face, corner, inside, degenerate) and the pushback clamp tests.

## Build/test result
- `npm run build`: **PASS** (`tsc --noEmit` has zero errors, and the vite build succeeds).
- `npm test`: **PASS**. 9 files and 113 tests passed (WallSpawner 31, PlayerStun 14, config 5, the rest unchanged).

## Design issues
1. **UML is out of date (doc 3.3).** The `Player` class diagram still shows `+applyStun(wall, from)`. The coordinator asked me to drop the unused `from`, so the code is now `applyStun(wall: StunSource): boolean`. The diagram should become `+applyStun(wall)`, or the Evaluator will flag a signature mismatch.
2. **The no-overlap rule (doc 2.4) can't happen with defaults.** With a cap of 1, a live wall always causes the skip before any candidate is tried, so "must not overlap an existing wall" is never reached. It still holds and is tested with a configured cap of 4. The doc could note that it only applies when the cap is above 1.
3. **The `StunWall.stunDuration` parameter is not in the doc.** The 4th constructor parameter of `StunWall` (stunDuration) predates this task. I used it in one test and did not change it.
