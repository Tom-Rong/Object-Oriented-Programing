import { Hazard } from './Hazard';
import type { IStunning, IUpdatable, Vec2 } from './interfaces';
import type { RectBounds } from './CollisionSystem';
import { STUN, WALL } from './config';

/**
 * Doc 3.2: a static rectangle that stuns and expires after its lifetime (doc 2.3, 2.4).
 * Doc 2.4 v5 "Once per wall": after its stun the wall is spent (`markSpent()`). A spent wall
 * stays until it expires but can no longer stun.
 * `position` is the wall's CENTER. `getBounds()` returns a rect whose x/y is the TOP-LEFT corner.
 */
export class StunWall extends Hazard implements IStunning, IUpdatable {
  readonly w: number;
  readonly h: number;
  readonly stunDuration: number;
  /** Seconds left before the wall expires. */
  remaining: number;
  private isSpent = false;

  constructor(
    center: Vec2,
    size: number = WALL.size,
    lifetime: number = WALL.lifetime,
    stunDuration: number = STUN.duration,
  ) {
    super(center);
    this.w = size;
    this.h = size;
    this.remaining = lifetime;
    this.stunDuration = stunDuration;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    this.remaining = Math.max(0, this.remaining - dt);
  }

  isExpired(): boolean {
    return this.remaining <= 0;
  }

  /** True once this wall has stunned the player (doc 2.4 v5). False at spawn. */
  get spent(): boolean {
    return this.isSpent;
  }

  /** Marks the wall as used up: it can never stun again. Idempotent. */
  markSpent(): void {
    this.isSpent = true;
  }

  getBounds(): RectBounds {
    return {
      kind: 'rect',
      x: this.position.x - this.w / 2,
      y: this.position.y - this.h / 2,
      w: this.w,
      h: this.h,
    };
  }
}
