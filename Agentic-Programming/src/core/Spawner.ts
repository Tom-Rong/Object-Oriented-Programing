import { Projectile } from './Projectile';
import type { Vec2 } from './interfaces';
import { ARENA, PROJECTILE, SPAWNER, type ArenaSize } from './config';

/** Tolerance (s) so that e.g. 20 frames of 0.05 s reach exactly 1.0 s despite float rounding. */
const EPSILON = 1e-9;

/**
 * Doc 3.2: decides when to spawn a projectile, picks an edge point, and computes the aim
 * velocity (doc 2.3 "Projectile spawn", "Projectile spawn details", v6).
 *
 * Timing: `interval` is in **milliseconds** (doc 2.3 base 1000 ms, difficulty floor 250 ms, guard 1 ms);
 * `dt` is in seconds like everywhere else. Elapsed time is accumulated and the leftover is
 * kept after each spawn, so the first spawn is at `interval` (1.0 s at base) and long frames
 * do not lose spawns: one spawn is reported per call, and calling `update(0, interval)` again
 * reports any further spawn still owed.
 */
export class Spawner {
  private elapsed = 0;

  constructor(
    private readonly arena: ArenaSize = ARENA,
    readonly radius: number = PROJECTILE.radius,
  ) {}

  /**
   * Advances the timer by `dt` seconds; true when a spawn is due (`interval` in ms).
   * Guard (doc 2.3 v8): any interval below 1 ms (including 0, negative and NaN) is treated as
   * 1 ms, so a 0.05 s frame owes at most 50 spawns and the `dt = 0` catch-up loop always ends.
   */
  update(dt: number, interval: number): boolean {
    if (dt > 0) this.elapsed += dt;
    const ms = interval >= SPAWNER.minInterval ? interval : SPAWNER.minInterval;
    const step = ms / 1000;
    if (this.elapsed + EPSILON >= step) {
      this.elapsed = Math.max(0, this.elapsed - step);
      return true;
    }
    return false;
  }

  /**
   * Picks one uniformly random point along the arena's whole border (one `rng` call mapped onto
   * the perimeter, 2 * (width + height) = 4160 px at 1280x800), so every spot is equally likely
   * and longer sides get proportionally more projectiles (doc 2.3 v6). The projectile starts
   * exactly on the edge and flies at `speed` px/s toward `target` as it is now. If that aim has
   * zero length, it aims at the arena center instead.
   */
  spawn(target: Vec2, speed: number, rng: () => number): Projectile {
    const start = this.edgePoint(rng);
    let dir = this.normalize({ x: target.x - start.x, y: target.y - start.y });
    if (!dir) {
      const center = { x: this.arena.width / 2, y: this.arena.height / 2 };
      dir = this.normalize({ x: center.x - start.x, y: center.y - start.y }) ?? { x: 0, y: 1 };
    }
    return new Projectile(start, { x: dir.x * speed, y: dir.y * speed }, this.radius);
  }

  /**
   * Maps one rng value onto the border, walking clockwise from the top-left corner:
   * top (left to right), right (top to bottom), bottom (right to left), left (bottom to top).
   * Corners: 0 -> (0, 0), W -> (W, 0), W + H -> (W, H), 2W + H -> (0, H).
   */
  private edgePoint(rng: () => number): Vec2 {
    const { width: w, height: h } = this.arena;
    const perimeter = 2 * (w + h);
    const d = Math.min(1, Math.max(0, rng())) * perimeter;
    if (d < w) return { x: d, y: 0 };
    if (d < w + h) return { x: w, y: d - w };
    if (d < 2 * w + h) return { x: w - (d - w - h), y: h };
    return { x: 0, y: Math.max(0, h - (d - 2 * w - h)) };
  }

  private normalize(v: Vec2): Vec2 | null {
    const len = Math.hypot(v.x, v.y);
    if (!(len > 0)) return null;
    return { x: v.x / len, y: v.y / len };
  }
}
