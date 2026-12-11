import { Projectile } from '../Projectile';
import { Shard } from './Shard';
import type { ISplitting, Vec2 } from '../interfaces';
import { SHARD, SPLITTER } from '../config';

/** Small tolerance (px) so a float sum of steps that reaches the split distance exactly counts. */
const EPSILON = 1e-9;

/**
 * Doc 2.8 (v17 Split details, v18): a circle (radius 12) that splits once. It adds up how far it has flown;
 * in the frame that sum reaches 400 px (a set distance, not depending on the aim point or the player) it is due, and `takeChildren` (doc 3.5 step 6b)
 * returns its two Shards: 12 px either side of its center, both flying straight at the player (v19), at
 * 1.2 x base speed x its own difficulty multiplier. It is due only in that one frame (until the next `update`), so a Splitter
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
   * Doc 3.1 ISplitting (v19): its two Shards [left, right] if it is due, otherwise none. They start 12 px to the left
   * and right of its center, sideways to the direction from its center to `playerPos`, and each flies straight at
   * `playerPos`, so they converge on the player. If the player is within 12 px of its center (or the position is not
   * finite), the sideways offset is taken from its own direction and both fly in its own direction.
   * Returns them only once; the caller replaces the Splitter with them.
   */
  takeChildren(playerPos: Vec2): Projectile[] {
    if (!this.dueNow) return [];
    this.dueNow = false;
    const speed = this.speed;
    if (!(speed > 0)) return [];
    const toPlayer = { x: playerPos.x - this.position.x, y: playerPos.y - this.position.y };
    const distance = Math.hypot(toPlayer.x, toPlayer.y);
    const aimAtPlayer = distance > SHARD.sideOffset && Number.isFinite(distance);
    const forward = aimAtPlayer
      ? { x: toPlayer.x / distance, y: toPlayer.y / distance }
      : { x: this.velocity.x / speed, y: this.velocity.y / speed };
    // y points down on screen, so (y, -x) is a quarter turn to the left (as seen) of `forward`.
    const left = { x: forward.y, y: -forward.x };
    const make = (side: number) => {
      const start = {
        x: this.position.x + left.x * SHARD.sideOffset * side,
        y: this.position.y + left.y * SHARD.sideOffset * side,
      };
      const dir = aimAtPlayer ? unit({ x: playerPos.x - start.x, y: playerPos.y - start.y }) ?? forward : forward;
      return new Shard(start, { x: dir.x * this.shardSpeed, y: dir.y * this.shardSpeed });
    };
    return [make(1), make(-1)];
  }
}

function unit(v: Vec2): Vec2 | null {
  const len = Math.hypot(v.x, v.y);
  return len > 0 && Number.isFinite(len) ? { x: v.x / len, y: v.y / len } : null;
}
