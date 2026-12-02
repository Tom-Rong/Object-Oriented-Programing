import { StunWall } from './StunWall';
import type { Vec2 } from './interfaces';
import { WALL } from './config';

/**
 * Doc 3.2 (v7): decides when to spawn a stun wall and creates it as a ring centered on the
 * player (doc 2.4). No rng, no arena-fit check, no retries; the ring may extend past the arena
 * edge. No difficulty scaling.
 */
export class WallSpawner {
  private elapsed = 0;

  constructor(
    readonly interval: number = WALL.spawnInterval,
    readonly maxWalls: number = WALL.max,
  ) {}

  /** Advances the timer; true when a spawn is due (first at `interval`, then every `interval`). */
  update(dt: number): boolean {
    if (dt > 0) this.elapsed += dt;
    if (this.elapsed >= this.interval) {
      this.elapsed -= this.interval;
      return true;
    }
    return false;
  }

  /**
   * Returns null (skip) while `maxWalls` live walls exist (doc 2.4 v4: one at a time).
   * Otherwise returns a new ring centered on a copy of `playerPos` (it does not follow the player).
   */
  spawn(playerPos: Vec2, walls: readonly StunWall[]): StunWall | null {
    const live = walls.filter((w) => !w.isExpired()).length;
    if (live >= this.maxWalls) return null;
    return new StunWall({ x: playerPos.x, y: playerPos.y });
  }
}
