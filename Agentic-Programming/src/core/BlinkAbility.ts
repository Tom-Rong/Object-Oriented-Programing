import type { Vec2 } from './interfaces';
import { BLINK } from './config';

/**
 * Doc 3.2: tracks the blink cooldown and computes the landing point (doc 2.3 "Blink details (v9)").
 * The landing point is not limited by the arena here: Player clamps it.
 */
export class BlinkAbility {
  private left = 0;

  constructor(
    readonly range: number = BLINK.range,
    readonly cooldown: number = BLINK.cooldown,
  ) {}

  /** Seconds until the blink is ready again (0 when ready, as in a new run). */
  get remaining(): number {
    return this.left;
  }

  canBlink(): boolean {
    return this.left <= 0;
  }

  /**
   * Starts the cooldown and returns the landing point: the cursor itself when within `range`,
   * otherwise `range` px toward it. Returns null, with no cooldown used, while on cooldown or when
   * the cursor gives no direction (exactly on `from`, or not a finite point).
   */
  use(from: Vec2, cursor: Vec2): Vec2 | null {
    if (!this.canBlink()) return null;
    const dx = cursor.x - from.x;
    const dy = cursor.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (!(dist > 0) || !Number.isFinite(dist)) return null;
    this.left = this.cooldown;
    if (dist <= this.range) return { x: cursor.x, y: cursor.y };
    return { x: from.x + (dx / dist) * this.range, y: from.y + (dy / dist) * this.range };
  }

  /** Counts the cooldown down; a rest within the 1e-9 s tolerance counts as ready. */
  update(dt: number): void {
    if (!(dt > 0)) return;
    this.left -= dt;
    if (this.left <= BLINK.tolerance) this.left = 0;
  }
}
