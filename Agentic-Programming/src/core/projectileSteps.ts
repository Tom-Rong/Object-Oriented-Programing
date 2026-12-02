import type { Player } from './Player';
import type { Projectile } from './Projectile';
import type { CollisionSystem } from './CollisionSystem';
import type { Vec2 } from './interfaces';
import type { ArenaSize } from './config';

/**
 * Doc 3.5 step 5: `projectile.update(dt)` for each projectile, then drop the ones outside the
 * arena + margin (F5, V7). Returns the kept projectiles (a new array).
 */
export function updateProjectiles(projectiles: readonly Projectile[], dt: number, arena: ArenaSize): Projectile[] {
  for (const p of projectiles) p.update(dt);
  return projectiles.filter((p) => !p.isOutside(arena));
}

/**
 * Doc 3.5 step 6 / F3: swept check of the player against every projectile, using the start and
 * end positions of BOTH for this frame. The player's start is passed in (captured by the caller
 * before step 1); the projectile's start is `position - velocity * dt` (it moved in a straight
 * line during step 5). A hit is a closest distance <= the sum of the radii (6 + 14 = 20 px).
 *
 * Projectiles are lethal at all times, including while the player is stunned or immune
 * (doc 2.3 v6): stun state is deliberately not checked.
 *
 * On a hit, sets `player.alive = false` and returns the projectile; otherwise returns null.
 * Does nothing (returns null) if the player is already dead.
 */
export function resolveProjectileHit(
  player: Player,
  playerStart: Vec2,
  projectiles: readonly Projectile[],
  dt: number,
  collision: CollisionSystem,
): Projectile | null {
  if (!player.alive) return null;
  const step = dt > 0 ? dt : 0;
  for (const p of projectiles) {
    const pStart = { x: p.position.x - p.velocity.x * step, y: p.position.y - p.velocity.y * step };
    if (collision.sweptCircleCircle(playerStart, player.position, pStart, p.position, player.radius + p.radius)) {
      player.alive = false;
      return p;
    }
  }
  return null;
}
