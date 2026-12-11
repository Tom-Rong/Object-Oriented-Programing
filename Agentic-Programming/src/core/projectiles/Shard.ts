import { Projectile } from '../Projectile';
import type { Vec2 } from '../interfaces';
import { SHARD } from '../config';

/**
 * Doc 2.8 (v17): a small circle (radius 6) that only comes from a Splitter. It flies straight until it is
 * removed; it never splits or turns. Its speed is set by the Splitter that makes it.
 */
export class Shard extends Projectile {
  override readonly kind = 'shard';

  constructor(position: Vec2, velocity: Vec2) {
    super(position, velocity, SHARD.radius);
  }
}
