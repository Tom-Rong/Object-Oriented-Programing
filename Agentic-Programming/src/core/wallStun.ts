import type { Player } from './Player';
import type { StunWall } from './StunWall';
import type { CollisionSystem } from './CollisionSystem';

/**
 * Doc 3.5 step 3 (v7): check the player only against walls that are armed and not spent. If the player
 * is not stunned or immune and touches one (ring band, doc 2.4 v7), `player.applyStun(wall)`; if that returns true,
 * `wall.markSpent()`. Player knows nothing about `spent`; StunWall owns it; this function only
 * wires the two together so GameScene and the tests run the same code.
 *
 * Returns the wall that stunned the player this frame, or null.
 */
export function resolveWallStun(
  player: Player,
  walls: readonly StunWall[],
  collision: CollisionSystem,
): StunWall | null {
  if (!player.canBeStunned()) return null;
  const bounds = player.getBounds();
  if (bounds.kind !== 'circle') return null;
  const hit = walls.find((w) => w.isArmed() && !w.spent && collision.circleRing(bounds, w.getBounds()));
  if (!hit || !player.applyStun(hit)) return null;
  hit.markSpent();
  return hit;
}
