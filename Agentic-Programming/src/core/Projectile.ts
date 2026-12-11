import { Hazard } from './Hazard';
import type { ILethal, IUpdatable, Vec2 } from './interfaces';
import type { ProjectileBounds } from './CollisionSystem';
import { PROJECTILE, type ArenaSize } from './config';

/**
 * Which type a projectile is (doc 2.8). The skins map every kind to a drawing with a `Record`, so a new
 * kind without a drawing is a compile error instead of an invisible projectile.
 */
export type ProjectileKind = 'bolt' | 'lance' | 'wave' | 'crescent' | 'seeker' | 'splitter' | 'shard';

/**
 * Doc 3.2: moves in a straight line with a fixed velocity (doc 2.3). On its own it is the Bolt, a small
 * circle; the other types (core/projectiles) extend it with their own shape (doc 2.8).
 * `position` is the CENTER. Lethal at all times (doc 2.3 v6 "Projectiles vs stun").
 * Projectiles pass over walls: nothing here knows about walls.
 */
export class Projectile extends Hazard implements IUpdatable, ILethal {
  readonly lethal = true as const;
  readonly kind: ProjectileKind = 'bolt';
  readonly velocity: Vec2;
  /**
   * How far the last `update` moved it, in a straight line. The hit check (doc 3.5 step 6) uses this,
   * so it stays right when a type turns at the end of the frame (doc 2.8 Turn details).
   */
  lastMove: Vec2 = { x: 0, y: 0 };

  constructor(
    position: Vec2,
    velocity: Vec2,
    readonly radius: number = PROJECTILE.radius,
  ) {
    super(position);
    this.velocity = { x: velocity.x, y: velocity.y };
  }

  /** Distance from the center to the farthest point of the shape (doc 2.8 removal rule). */
  get reach(): number {
    return this.radius;
  }

  /** Moves `velocity * dt`. Non-positive dt does nothing (and `lastMove` becomes zero). */
  update(dt: number): void {
    if (!(dt > 0)) {
      this.lastMove = { x: 0, y: 0 };
      return;
    }
    this.lastMove = { x: this.velocity.x * dt, y: this.velocity.y * dt };
    this.position = {
      x: this.position.x + this.lastMove.x,
      y: this.position.y + this.lastMove.y,
    };
  }

  /** Speed in px/s (never changes after spawn, doc 2.8). */
  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.y);
  }

  /**
   * Points the velocity at `point`, keeping the speed (used by the turning types, doc 2.8).
   * Does nothing and returns false if `point` is the current position or not finite.
   */
  protected turnToward(point: Vec2): boolean {
    const dx = point.x - this.position.x;
    const dy = point.y - this.position.y;
    const len = Math.hypot(dx, dy);
    if (!(len > 0) || !Number.isFinite(len)) return false;
    const speed = this.speed;
    this.velocity.x = (dx / len) * speed;
    this.velocity.y = (dy / len) * speed;
    return true;
  }

  /**
   * Doc 2.3 cleanup / V7: true once the whole shape is past the arena edge plus `margin`
   * (default 20 px) on any side, using `reach` in every direction. A shape exactly touching the margin line is still kept.
   */
  isOutside(arena: ArenaSize, margin: number = PROJECTILE.outsideMargin): boolean {
    const { x, y } = this.position;
    const r = this.reach;
    return (
      x + r < -margin ||
      y + r < -margin ||
      x - r > arena.width + margin ||
      y - r > arena.height + margin
    );
  }

  getBounds(): ProjectileBounds {
    return { kind: 'circle', x: this.position.x, y: this.position.y, r: this.radius };
  }
}
