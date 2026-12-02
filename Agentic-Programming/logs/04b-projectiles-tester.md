# 04b Projectiles: Tester report (re-test of B1)

**Overall verdict: PASS.** B1 is fixed. The new test covers doc 2.3 "Projectile vs walls:
Projectiles pass over walls" for both a live and a spent wall. Build and all 207 tests pass. No
`src/` file changed since my 04 run. All other results (V1-V8, F-results) carry over from
`logs/04-projectiles-tester.md`.

Scope (as instructed): build, tests, change check, and review of the new test. No browser, no
dev server, no timing measurements.

## Commands
| Command | Exit code | Result |
|---|---|---|
| `npm run build` (`tsc --noEmit && vite build`) | 0 | 0 TypeScript errors, 25 modules transformed, built in 5.01 s. Only the usual Phaser chunk size note |
| `npm test` (vitest 3.2.4) | 0 | **14 files, 207 passed, 0 failed** (205 in the 04 run, +2). `tests/projectileSteps.test.ts`: 23 tests, all pass |

## Change check
- `git status --short` matches the snapshot from before this re-test. The only new untracked
  file is `logs/04b-projectiles-developer.md`. `tests/projectileSteps.test.ts` is also untracked,
  so `git diff --stat` cannot show it. `git diff --stat` lists the same 7 tracked files as in the
  04 run.
- `find . -newer logs/04-projectiles-tester.md` (excluding node_modules and dist) returns only
  `logs/04b-projectiles-developer.md` (20:30:38) and `tests/projectileSteps.test.ts` (20:30:20).
- Newest `src/` file: `src/core/Spawner.ts` at 20:14:24. All `src/` mtimes are before my 04 report
  (20:29:21). `DEVELOPMENT_DOC.md` is unchanged (20:21:58).
- Conclusion: only the test file and the developer log changed. No source or doc change.

## Review of the new test (tests/projectileSteps.test.ts lines 50-82)
`it.each([['live', false], ['spent', true]])('a projectile flies straight through a %s StunWall ...')`

| B1 requirement | Covered? | How |
|---|---|---|
| Live wall | Yes | `spent = false` case. `expect(before.spent).toBe(spent)` checks the setup |
| Spent wall | Yes | `wall.markSpent()` is called before the run, then the same check |
| Path really crosses the wall | Yes | Wall at (640, 400), 80x80 (x 600-680, y 360-440). Projectile starts at (500, 410) with v = (180, -20). It crosses x 600-680 at about t = 0.56-1.0 s, with y about 399-390, inside the wall. The test also checks `insideWallFrames > 0` using `circleRect` on each frame, so a bad setup would fail |
| Velocity kept | Yes | `expect(p.velocity).toEqual(v)` on every one of the 60 frames |
| Straight-line position kept | Yes | `position == start + v*t` to 9 digits on every frame |
| Not removed | Yes | `expect(list).toEqual([p])` on every frame. The run ends at x = 1040, inside the arena, so removal for leaving the arena cannot hide anything |
| Wall unchanged | Yes | A snapshot of position, w, h, `remaining` and `spent` is taken before the run and compared with `toEqual` after it |

**Would it fail if a wall stopped or removed a projectile?** Yes, for any change in
`Projectile.update` or `updateProjectiles`: a removal breaks the `toEqual([p])` check, and a stop,
slowdown or deflection breaks the velocity or position check on the next frame. If a wall were
marked spent, or its timer/shape changed, the snapshot check would fail.

**Limit (not a bug):** the test drives `updateProjectiles` directly, as doc 3.5 step 5 says to.
`updateProjectiles` takes no walls, so the test does not cover wall-projectile logic that someone
might later add in `GameScene.update`. I checked `src/game/scenes/GameScene.ts` (lines 75-96).
Today, projectiles and walls only interact through `updateProjectiles(this.projectiles, dt, ARENA)`,
which has no wall input. So the current behavior matches the doc, and the test covers the real
code path.

## Criteria
| Criterion | Result | Note |
|---|---|---|
| V1 build | PASS | Exit 0 |
| V2 tests, every core rule tested | PASS | 207/207. B1 is now covered, and doc 2.3 for feature 4 has no rule left without a test |
| V3-V8, F-results | Carried over from 04 | No `src/` change, so they still hold. See `logs/04-projectiles-tester.md` |
| V9-V11 | As in 04 | Carried over |
| V12 manual play-through | Needs human | |

## Bug list
None. B1 is closed.
