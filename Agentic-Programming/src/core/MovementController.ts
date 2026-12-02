import type { Vec2 } from './interfaces';
import { PLAYER } from './config';

/** Doc 3.2: computes the next position toward a target at a given speed (doc 2.3). */
export class MovementController {
  constructor(
    readonly speed: number = PLAYER.speed,
    readonly stopDistance: number = PLAYER.stopDistance,
  ) {}

  /** True when `from` is within `stopDistance` of `target`. */
  hasArrived(from: Vec2, target: Vec2): boolean {
    return Math.hypot(target.x - from.x, target.y - from.y) <= this.stopDistance;
  }

  /**
   * Next position after moving `dt` seconds in a straight line toward `target`.
   * Does not move when already within `stopDistance`; never overshoots the target.
   */
  step(from: Vec2, target: Vec2, dt: number): Vec2 {
    const dx = target.x - from.x;
    const dy = target.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= this.stopDistance || dt <= 0) return { x: from.x, y: from.y };
    const travel = this.speed * dt;
    if (travel >= dist) return { x: target.x, y: target.y };
    return { x: from.x + (dx / dist) * travel, y: from.y + (dy / dist) * travel };
  }
}
