import { Projectile } from '../Projectile';
import { Shard } from './Shard';
import type { ISplitting, Vec2 } from '../interfaces';
import { SHARD, SPLITTER } from '../config';

/** Small tolerance (px) so a float sum of steps that reaches the split distance exactly counts. */
const EPSILON = 1e-9;

/**
 * Doc 2.8 (v17 Split details, v18): a circle (radius 12) that splits once. It adds up how far it has flown;
 * in the frame that sum reaches 400 px (a set distance, not depending on the aim point or the player) it is due, and `takeChildren` (doc 3.5 step 6b)
 * returns its two Shards: at its center, 90 degrees left and right of its direction, at 1.2 x base speed x
 * its own difficulty multiplier. It is due only in that one frame (until the next `update`), so a Splitter
 * that is not split then (its center was outside the arena, checked by `splitProjectiles`) never splits.
 */
export class Splitter extends Projectile implements ISplitting {
  override readonly kind = 'splitter';
  /** Speed of its Shards: 1.2 x base speed x the multiplier it was spawned with. */
  readonly shardSpeed: number;
  private flown = 0;
  private reached = false;
  private dueNow = false;

  constructor(position: Vec2, velocity: Vec2) {
    super(position, velocity, SPLITTER.radius);
    this.shardSpeed = (this.speed / SPLITTER.speed) * SHARD.speed;
  }

  /** True in the frame it has reached its split distance (until it is split or moves again). */
  get due(): boolean {
    return this.dueNow;
  }

  /** Moves in a straight line; becomes due at the end of the frame that reaches the split distance. */
  override update(dt: number): void {
    super.update(dt);
    this.flown += Math.hypot(this.lastMove.x, this.lastMove.y);
    this.dueNow = false;
    if (!this.reached && this.flown + EPSILON >= SPLITTER.splitDistance) {
      this.reached = true;
      this.dueNow = true;
    }
  }

  /**
   * Doc 3.1 ISplitting: its two Shards [left, right] if it is due, otherwise none. Returns them only once;
   * the caller replaces the Splitter with them.
   */
  takeChildren(): Projectile[] {
    if (!this.dueNow) return [];
    this.dueNow = false;
    const speed = this.speed;
    if (!(speed > 0)) return [];
    const ux = this.velocity.x / speed;
    const uy = this.velocity.y / speed;
    const at = () => ({ x: this.position.x, y: this.position.y });
    // y points down on screen, so (uy, -ux) is a quarter turn to the left of the flight direction.
    return [
      new Shard(at(), { x: uy * this.shardSpeed, y: -ux * this.shardSpeed }),
      new Shard(at(), { x: -uy * this.shardSpeed, y: ux * this.shardSpeed }),
    ];
  }
}
