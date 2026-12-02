import { Entity } from './Entity';
import type { Bounds, ICollidable, IMovable, IUpdatable, Vec2 } from './interfaces';
import { ARENA, PLAYER, type ArenaSize } from './config';
import { MovementController } from './MovementController';

/**
 * Doc 3.2: holds the player's state and delegates to its components.
 * Feature 2 scope: movement and arena clamp only. Dash (DashAbility) and stun
 * (StunStatus, applyStun) are added by later backlog items.
 */
export class Player extends Entity implements IUpdatable, ICollidable, IMovable {
  readonly radius: number = PLAYER.radius;
  alive = true;
  private target: Vec2 | null = null;

  constructor(
    position: Vec2 = PLAYER.start,
    private readonly arena: ArenaSize = ARENA,
    private readonly movement: MovementController = new MovementController(),
  ) {
    super(position);
    this.clampToArena();
  }

  /** Current move target, or null when standing still. */
  getTarget(): Vec2 | null {
    return this.target ? { x: this.target.x, y: this.target.y } : null;
  }

  /** Target is clamped to the reachable area so the player can always arrive. */
  setTarget(p: Vec2): void {
    this.target = this.clamp(p);
  }

  stop(): void {
    this.target = null;
  }

  /** Doc 3.5 step 2: movement, then clamp to the arena. */
  update(dt: number): void {
    if (this.target) {
      this.position = this.movement.step(this.position, this.target, dt);
      if (this.movement.hasArrived(this.position, this.target)) this.target = null;
    }
    this.clampToArena();
  }

  getBounds(): Bounds {
    return { kind: 'circle', x: this.position.x, y: this.position.y, r: this.radius };
  }

  /** Keeps the whole circle inside the arena (doc 2.3, F6). */
  private clampToArena(): void {
    this.position = this.clamp(this.position);
  }

  private clamp(p: Vec2): Vec2 {
    const r = this.radius;
    return {
      x: Math.min(Math.max(p.x, r), this.arena.width - r),
      y: Math.min(Math.max(p.y, r), this.arena.height - r),
    };
  }
}
