import { Projectile } from '../Projectile';
import type { CapsuleBounds } from '../CollisionSystem';
import type { Vec2 } from '../interfaces';
import { WAVE } from '../config';
import { capsuleAt, capsuleExtent, halfLine, unitVector } from './capsule';

/** Doc 2.8: a wide capsule lying across its path (a to b is a quarter turn clockwise on screen from the path). */
export class Wave extends Projectile {
  override readonly kind = 'wave';
  private readonly half: Vec2;

  constructor(position: Vec2, velocity: Vec2) {
    super(position, velocity, WAVE.thickness / 2);
    this.half = Wave.halfFor(unitVector(velocity));
  }

  /** How far a Wave flying along the unit vector `direction` reaches from its center along `normal`. */
  static extentAlong(direction: Vec2, normal: Vec2): number {
    return capsuleExtent(Wave.halfFor(direction), WAVE.thickness / 2, normal);
  }

  private static halfFor(direction: Vec2): Vec2 {
    return halfLine({ x: -direction.y, y: direction.x }, WAVE.length, WAVE.thickness);
  }

  override get reach(): number {
    return WAVE.length / 2;
  }

  override getBounds(): CapsuleBounds {
    return capsuleAt(this.position, this.half, this.radius);
  }
}
