import { Entity } from './Entity';
import type { Bounds, ICollidable, IMovable, IStunning, IUpdatable, Vec2 } from './interfaces';
import { ARENA, PLAYER, type ArenaSize } from './config';
import { MovementController } from './MovementController';
import { BlinkAbility } from './BlinkAbility';
import { StunStatus } from './StunStatus';

/** Anything that can stun the player on contact (a StunWall in practice). */
export type StunSource = IStunning & ICollidable;

/**
 * Doc 3.2: holds the player's state and delegates to its components
 * (MovementController for movement, StunStatus for stun/immunity timers, BlinkAbility for
 * the blink).
 */
export class Player extends Entity implements IUpdatable, ICollidable, IMovable {
  readonly radius: number = PLAYER.radius;
  alive = true;
  private target: Vec2 | null = null;

  constructor(
    position: Vec2 = PLAYER.start,
    private readonly arena: ArenaSize = ARENA,
    private readonly movement: MovementController = new MovementController(),
    private readonly stunStatus: StunStatus = new StunStatus(),
    private readonly blinkAbility: BlinkAbility = new BlinkAbility(),
  ) {
    super(position);
    this.clampToArena();
  }

  /** Current move target, or null when standing still. */
  getTarget(): Vec2 | null {
    return this.target ? { x: this.target.x, y: this.target.y } : null;
  }

  /**
   * Target is clamped to the reachable area so the player can always arrive.
   * Ignored while stunned (doc 2.1).
   */
  setTarget(p: Vec2): void {
    if (this.isStunned()) return;
    this.target = this.clamp(p);
  }

  stop(): void {
    this.target = null;
  }

  isStunned(): boolean {
    return this.stunStatus.isStunned();
  }

  isImmune(): boolean {
    return this.stunStatus.isImmune();
  }

  /** True when a wall touch would stun the player now (not stunned and not immune). */
  canBeStunned(): boolean {
    return !this.isStunned() && !this.isImmune();
  }

  /**
   * Doc 2.3 stun on contact (v4): stop and lose the target, stun for `wall.stunDuration`.
   * The player is frozen where it touched the wall (no pushback): its position is unchanged.
   * It may still overlap the wall; the immunity after the stun lets it walk off.
   *
   * Returns false and does nothing while stunned or immune (no stun-lock, F4).
   */
  applyStun(wall: StunSource): boolean {
    if (!this.canBeStunned()) return false;
    if (!this.stunStatus.stun(wall.stunDuration)) return false;
    this.stop();
    return true;
  }

  /**
   * Doc 2.3 "Blink details (v9)": teleports to the cursor, or the blink range toward it, clamped to
   * the arena. Clears the move target. Rings and projectiles in between do not matter. Returns
   * false, with no cooldown used, while stunned, dead, on cooldown, or when the cursor is exactly
   * on the player.
   */
  blink(cursor: Vec2): boolean {
    if (!this.alive || this.isStunned()) return false;
    const landing = this.blinkAbility.use(this.position, cursor);
    if (!landing) return false;
    this.position = this.clamp(landing);
    this.stop();
    return true;
  }

  /** Seconds until the blink is ready (0 when ready). */
  blinkRemaining(): number {
    return this.blinkAbility.remaining;
  }

  /** Doc 3.5 step 2: stun and blink timers, then movement (skipped while stunned), then clamp to the arena. */
  update(dt: number): void {
    this.stunStatus.update(dt);
    this.blinkAbility.update(dt); // also while stunned
    if (this.target && !this.isStunned()) {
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
