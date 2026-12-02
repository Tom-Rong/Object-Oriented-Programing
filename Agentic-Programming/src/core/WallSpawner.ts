import { StunWall } from './StunWall';
import type { Vec2 } from './interfaces';
import { WALL, type ArenaSize } from './config';
import { CollisionSystem, type RectBounds } from './CollisionSystem';

/**
 * Doc 3.2: decides when to spawn a stun wall and picks a valid spot on the ring
 * around the player (doc 2.4). No difficulty scaling.
 */
export class WallSpawner {
  private elapsed = 0;

  constructor(
    readonly interval: number = WALL.spawnInterval,
    readonly distance: number = WALL.spawnDistance,
    readonly size: number = WALL.size,
    readonly maxWalls: number = WALL.max,
    readonly maxRetries: number = WALL.maxRetries,
    private readonly collision: CollisionSystem = new CollisionSystem(),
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
   * Skips (null, before any rng call) while `maxWalls` live walls exist (doc 2.4 v4: one at a
   * time). Otherwise tries one random angle plus up to `maxRetries` more. A candidate is valid
   * when the whole wall is inside the arena and does not overlap any live wall. Returns null
   * (skip) when every attempt failed.
   */
  spawn(playerPos: Vec2, walls: readonly StunWall[], arena: ArenaSize, rng: () => number): StunWall | null {
    const live = walls.filter((w) => !w.isExpired());
    if (live.length >= this.maxWalls) return null;
    const half = this.size / 2;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const angle = rng() * Math.PI * 2;
      const c = {
        x: playerPos.x + Math.cos(angle) * this.distance,
        y: playerPos.y + Math.sin(angle) * this.distance,
      };
      const rect: RectBounds = { kind: 'rect', x: c.x - half, y: c.y - half, w: this.size, h: this.size };
      if (!this.insideArena(rect, arena)) continue;
      if (live.some((w) => this.collision.rectRect(rect, w.getBounds()))) continue;
      return new StunWall(c, this.size);
    }
    return null;
  }

  private insideArena(r: RectBounds, arena: ArenaSize): boolean {
    return r.x >= 0 && r.y >= 0 && r.x + r.w <= arena.width && r.y + r.h <= arena.height;
  }
}
