import { Hazard } from './Hazard';
import type { ILethal, IUpdatable, Vec2 } from './interfaces';
import type { ProjectileBounds } from './CollisionSystem';
import { PROJECTILE, type ArenaSize } from './config';

/**
 * Doc 3.2: moves in a straight line with a fixed velocity (doc 2.3). On its own it is the Bolt, a small
 * circle; the other types (core/projectiles) extend it with their own shape (doc 2.8).
 * `position` is the CENTER. Lethal at all times (doc 2.3 v6 "Projectiles vs stun").
 * Projectiles pass over walls: nothing here knows about walls.
 */
export class Projectile extends Hazard implements IUpdatable, ILethal {
  readonly lethal = true as const;
  readonly velocity: Vec2;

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

  /** Moves `velocity * dt`. Non-positive dt does nothing. */
  update(dt: number): void {
    if (!(dt > 0)) return;
    this.position = {
      x: this.position.x + this.velocity.x * dt,
      y: this.position.y + this.velocity.y * dt,
    };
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
