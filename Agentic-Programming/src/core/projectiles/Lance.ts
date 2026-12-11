import { Projectile } from '../Projectile';
import type { CapsuleBounds } from '../CollisionSystem';
import type { Vec2 } from '../interfaces';
import { LANCE } from '../config';
import { capsuleAt, capsuleExtent, halfLine, unitVector } from './capsule';

/** Doc 2.8: a long, thin capsule that points along its path (end b is the tip). */
export class Lance extends Projectile {
  override readonly kind = 'lance';
  private readonly half: Vec2;

  constructor(position: Vec2, velocity: Vec2) {
    super(position, velocity, LANCE.thickness / 2);
    this.half = Lance.halfFor(unitVector(velocity));
  }

  /** How far a Lance flying along the unit vector `direction` reaches from its center along `normal`. */
  static extentAlong(direction: Vec2, normal: Vec2): number {
    return capsuleExtent(Lance.halfFor(direction), LANCE.thickness / 2, normal);
  }

  private static halfFor(direction: Vec2): Vec2 {
    return halfLine(direction, LANCE.length, LANCE.thickness);
  }

  override get reach(): number {
    return LANCE.length / 2;
  }

  override getBounds(): CapsuleBounds {
    return capsuleAt(this.position, this.half, this.radius);
  }
}
