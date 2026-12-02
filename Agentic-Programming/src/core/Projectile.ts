import { Hazard } from './Hazard';
import type { ILethal, IUpdatable, Vec2 } from './interfaces';
import type { CircleBounds } from './CollisionSystem';
import { PROJECTILE, type ArenaSize } from './config';

/**
 * Doc 3.2: moves in a straight line with a fixed velocity (doc 2.3).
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

  /** Moves `velocity * dt`. Non-positive dt does nothing. */
  update(dt: number): void {
    if (!(dt > 0)) return;
    this.position = {
      x: this.position.x + this.velocity.x * dt,
      y: this.position.y + this.velocity.y * dt,
    };
  }

  /**
   * Doc 2.3 cleanup / V7: true once the whole circle is past the arena edge plus `margin`
   * (default 20 px) on any side. A circle exactly touching the margin line is still kept.
   */
  isOutside(arena: ArenaSize, margin: number = PROJECTILE.outsideMargin): boolean {
    const { x, y } = this.position;
    const r = this.radius;
    return (
      x + r < -margin ||
      y + r < -margin ||
      x - r > arena.width + margin ||
      y - r > arena.height + margin
    );
  }

  getBounds(): CircleBounds {
    return { kind: 'circle', x: this.position.x, y: this.position.y, r: this.radius };
  }
}
