import { Projectile } from '../Projectile';
import type { Vec2 } from '../interfaces';
import { ARENA, CRESCENT, type ArenaSize } from '../config';

/**
 * Doc 2.8: a circle (radius 18, v16) that comes back. It flies straight across; once its center is outside
 * the arena after having been inside, it turns once, at the end of that frame, toward its return point:
 * a point on its starting side, 200 px along from where it started (toward the side with more room,
 * clamped to that side). It keeps its speed and does not look at the player. Then it flies out normally.
 */
export class Crescent extends Projectile {
  override readonly kind = 'crescent';
  /** The point on the starting side it flies back to. */
  readonly returnPoint: Vec2;
  private entered = false;
  private turnedBack = false;

  constructor(position: Vec2, velocity: Vec2, private readonly arena: ArenaSize = ARENA) {
    super(position, velocity, CRESCENT.radius);
    this.returnPoint = Crescent.returnPointFor(position, arena);
  }

  /** True once it has turned around. */
  get turned(): boolean {
    return this.turnedBack;
  }

  /** Moves in a straight line, then (end of frame) turns if its center has just left the arena. */
  override update(dt: number): void {
    const before = this.position;
    super.update(dt);
    if (this.turnedBack || !(dt > 0)) return;
    // The center was inside at some point of this frame's straight move (catches short corner clips too).
    if (!this.entered) this.entered = this.segmentTouchesArena(before, this.position);
    if (this.entered && !this.centerInside(this.position)) {
      this.turnedBack = true;
      this.turnToward(this.returnPoint);
    }
  }

  /**
   * The starting side is the side the start position is outside of (doc 2.8 Start position); a start
   * inside the arena counts for the nearest side. Along that side it moves 200 px toward the end with more
   * room (ties go toward the larger coordinate), clamped to the side.
   */
  static returnPointFor(start: Vec2, arena: ArenaSize = ARENA): Vec2 {
    const { width: w, height: h } = arena;
    const shift = (at: number, length: number) => {
      const clamped = Math.min(length, Math.max(0, at));
      const moved = length - clamped >= clamped ? clamped + CRESCENT.returnShift : clamped - CRESCENT.returnShift;
      return Math.min(length, Math.max(0, moved));
    };
    const x = Number.isFinite(start.x) ? start.x : w / 2;
    const y = Number.isFinite(start.y) ? start.y : h / 2;
    const side = y < 0 ? 'top' : y > h ? 'bottom' : x < 0 ? 'left' : x > w ? 'right'
      : (['top', 'bottom', 'left', 'right'] as const)[argMin([y, h - y, x, w - x])];
    if (side === 'top') return { x: shift(x, w), y: 0 };
    if (side === 'bottom') return { x: shift(x, w), y: h };
    if (side === 'left') return { x: 0, y: shift(y, h) };
    return { x: w, y: shift(y, h) };
  }

  private centerInside(p: Vec2): boolean {
    return p.x >= 0 && p.x <= this.arena.width && p.y >= 0 && p.y <= this.arena.height;
  }

  /** True when the straight move from `a` to `b` passes through the arena (closed rectangle). */
  private segmentTouchesArena(a: Vec2, b: Vec2): boolean {
    let t0 = 0;
    let t1 = 1;
    const clip = (start: number, delta: number, min: number, max: number): boolean => {
      if (delta === 0) return start >= min && start <= max;
      let lo = (min - start) / delta;
      let hi = (max - start) / delta;
      if (lo > hi) [lo, hi] = [hi, lo];
      t0 = Math.max(t0, lo);
      t1 = Math.min(t1, hi);
      return t0 <= t1;
    };
    return clip(a.x, b.x - a.x, 0, this.arena.width) && clip(a.y, b.y - a.y, 0, this.arena.height);
  }
}

function argMin(values: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] < values[best]) best = i;
  return best;
}
