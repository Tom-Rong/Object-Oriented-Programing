import type { Projectile } from './Projectile';
import { ProjectileFactory, type ProjectileType } from './ProjectileFactory';
import type { Vec2 } from './interfaces';
import { ARENA, SPAWNER, type ArenaSize } from './config';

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
    private readonly factory: ProjectileFactory = new ProjectileFactory(),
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
   * First the factory picks the type (one `rng` call, doc 2.8), then one `rng` call picks a uniformly
   * random point along the arena's whole border (perimeter 4160 px at 1280x800, doc 2.3 v6).
   * The projectile starts just outside that point (doc 2.8 v13) and flies toward `target` as it is
   * now, at `speed` (px/s) times the type's own factor.
   */
  spawn(target: Vec2, speed: number, rng: () => number): Projectile {
    const type = this.factory.pick(rng);
    const { point, outward } = this.edgePoint(rng);
    const offset = this.startOffset(type, point, outward, target);
    const start = this.pointOutside(point, outward, offset);
    return this.factory.create(type, start, this.aim(start, target), speed, this.aimPoint(start, target));
  }

  /** The point `aim` heads for: `target`, or the arena center when that gives no direction. */
  private aimPoint(start: Vec2, target: Vec2): Vec2 {
    if (this.normalize({ x: target.x - start.x, y: target.y - start.y })) return { x: target.x, y: target.y };
    return { x: this.arena.width / 2, y: this.arena.height / 2 };
  }

  /**
   * Doc 2.8 Start position: how far outward the center must go so that the shape, turned the way it
   * will fly, just touches its side. Offset and aim depend on each other, so the offset is found by
   * halving a range. At `type.reach` the shape is always fully outside, and `high` only ever moves to
   * offsets that are also fully outside: the result is safe for any target. Both ends always close in
   * on each other; for targets inside the arena the aim changes smoothly, so they meet where the
   * shape touches its side.
   */
  private startOffset(type: ProjectileType, point: Vec2, outward: Vec2, target: Vec2): number {
    let low = 0;
    let high = type.reach;
    for (let i = 0; i < SPAWNER.offsetSteps; i++) {
      const mid = (low + high) / 2;
      const direction = this.aim(this.pointOutside(point, outward, mid), target);
      if (type.extentAlong(direction, outward) <= mid) high = mid;
      else low = mid;
    }
    return high;
  }

  private pointOutside(point: Vec2, outward: Vec2, offset: number): Vec2 {
    return { x: point.x + outward.x * offset, y: point.y + outward.y * offset };
  }

  /** Unit vector from `start` to `target`; toward the arena center when they are the same point. */
  private aim(start: Vec2, target: Vec2): Vec2 {
    const center = { x: this.arena.width / 2, y: this.arena.height / 2 };
    return this.normalize({ x: target.x - start.x, y: target.y - start.y })
      ?? this.normalize({ x: center.x - start.x, y: center.y - start.y })
      ?? { x: 0, y: 1 };
  }

  /**
   * Maps one rng value onto the border, walking clockwise from the top-left corner:
   * top (left to right), right (top to bottom), bottom (right to left), left (bottom to top).
   * `outward` is the direction away from the arena on that side; a corner belongs to the side that starts there.
   * Corners: 0 -> (0, 0), W -> (W, 0), W + H -> (W, H), 2W + H -> (0, H).
   */
  private edgePoint(rng: () => number): { point: Vec2; outward: Vec2 } {
    const { width: w, height: h } = this.arena;
    const perimeter = 2 * (w + h);
    const roll = rng();
    const d = (roll > 0 ? Math.min(1, roll) : 0) * perimeter; // NaN counts as 0
    if (d < w) return { point: { x: d, y: 0 }, outward: { x: 0, y: -1 } };
    if (d < w + h) return { point: { x: w, y: d - w }, outward: { x: 1, y: 0 } };
    if (d < 2 * w + h) return { point: { x: w - (d - w - h), y: h }, outward: { x: 0, y: 1 } };
    return { point: { x: 0, y: Math.max(0, h - (d - 2 * w - h)) }, outward: { x: -1, y: 0 } };
  }

  private normalize(v: Vec2): Vec2 | null {
    const len = Math.hypot(v.x, v.y);
    if (!(len > 0)) return null;
    return { x: v.x / len, y: v.y / len };
  }
}
