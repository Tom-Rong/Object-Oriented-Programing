import { Hazard } from './Hazard';
import type { IStunning, IUpdatable, Vec2 } from './interfaces';
import type { RingBounds } from './CollisionSystem';
import { STUN, WALL } from './config';

/**
 * Doc 3.2 (v7): a static ring (cage) that stuns and expires after its lifetime (doc 2.3, 2.4).
 * `position` is the ring's CENTER; `radius` goes to the MIDDLE of the band, `thickness` is the
 * band width (inner edge radius - thickness/2, outer edge radius + thickness/2).
 * Doc 2.4 v7 "Warning (arming)": for the first `armTime` seconds of its life the ring is arming and
 * cannot stun (`isArmed()` is false); the warning counts toward the lifetime.
 * Doc 2.4 v5 "Once per wall": after its stun the wall is spent (`markSpent()`). A spent wall
 * stays until it expires but can no longer stun.
 */
export class StunWall extends Hazard implements IStunning, IUpdatable {
  readonly radius: number;
  readonly thickness: number;
  readonly stunDuration: number;
  /** Seconds of warning after spawn before the ring can stun (doc 2.4 v7). */
  readonly armTime: number;
  /** Seconds left before the wall expires. */
  remaining: number;
  private isSpent = false;
  private elapsed = 0;

  constructor(
    center: Vec2,
    radius: number = WALL.ringRadius,
    thickness: number = WALL.thickness,
    lifetime: number = WALL.lifetime,
    stunDuration: number = STUN.duration,
    armTime: number = WALL.armTime,
  ) {
    super(center);
    this.radius = radius;
    this.thickness = thickness;
    this.remaining = lifetime;
    this.stunDuration = stunDuration;
    this.armTime = armTime;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    this.elapsed += dt;
    this.remaining = Math.max(0, this.remaining - dt);
  }

  isExpired(): boolean {
    return this.remaining <= 0;
  }

  /** Seconds since spawn (read-only). The Renderer uses it to flash the ring while arming. */
  get age(): number {
    return this.elapsed;
  }

  /** True once `armTime` seconds of the ring's life have passed (exactly at `armTime` counts). */
  isArmed(): boolean {
    return this.elapsed >= this.armTime;
  }

  /** True once this wall has stunned the player (doc 2.4 v5). False at spawn. */
  get spent(): boolean {
    return this.isSpent;
  }

  /** Marks the wall as used up: it can never stun again. Idempotent. */
  markSpent(): void {
    this.isSpent = true;
  }

  getBounds(): RingBounds {
    return {
      kind: 'ring',
      x: this.position.x,
      y: this.position.y,
      r: this.radius,
      thickness: this.thickness,
    };
  }
}
