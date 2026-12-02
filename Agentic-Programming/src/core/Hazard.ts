import { Entity } from './Entity';
import type { Bounds, ICollidable, Vec2 } from './interfaces';

/** Doc 3.2: abstract base class for things that harm the player (Projectile, StunWall). */
export abstract class Hazard extends Entity implements ICollidable {
  protected constructor(position: Vec2) {
    super(position);
  }

  abstract getBounds(): Bounds;
}
