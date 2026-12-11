import { Projectile } from '../Projectile';
import type { IRetargeting, Vec2 } from '../interfaces';
import { SEEKER } from '../config';

/** Small tolerance (px) so a float sum of steps that reaches exactly halfway counts. */
const EPSILON = 1e-9;

/**
 * Doc 2.8: a circle (radius 9) that changes direction once. When it has flown half the distance from its
 * start to its aim point, it decides once, at the end of that frame: if the player is 120 px away or more
 * it turns toward the player's position then; if closer, it never turns. Either way it then flies straight out.
 * The player's position comes in through `retarget` (doc 3.1 IRetargeting), called after every move.
 */
export class SeekerStar extends Projectile implements IRetargeting {
  override readonly kind = 'seeker';
  /** Distance it flies before it decides: half of start to aim point. */
  readonly decideAfter: number;
  private flown = 0;
  private hasDecided = false;
  private hasTurned = false;

  constructor(position: Vec2, velocity: Vec2, aimPoint: Vec2) {
    super(position, velocity, SEEKER.radius);
    const half = Math.hypot(aimPoint.x - position.x, aimPoint.y - position.y) / 2;
    this.decideAfter = Number.isFinite(half) ? half : 0;
  }

  /** True once it has made its one decision (turned or not). */
  get decided(): boolean {
    return this.hasDecided;
  }

  /** True if the decision was to turn. */
  get turned(): boolean {
    return this.hasTurned;
  }

  override update(dt: number): void {
    super.update(dt);
    this.flown += Math.hypot(this.lastMove.x, this.lastMove.y);
  }

  /**
   * Makes the one decision once it has flown half way; does nothing before that or after deciding.
   * The turn keeps the speed.
   */
  retarget(playerPos: Vec2): void {
    if (this.hasDecided || this.flown + EPSILON < this.decideAfter) return;
    this.hasDecided = true;
    const distance = Math.hypot(playerPos.x - this.position.x, playerPos.y - this.position.y);
    if (!(distance >= SEEKER.noTurnDistance)) return; // closer than 120 px (or not a number): never turns
    this.hasTurned = this.turnToward(playerPos);
  }
}
