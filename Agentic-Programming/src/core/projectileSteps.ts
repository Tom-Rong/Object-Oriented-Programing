import type { Player } from './Player';
import type { Projectile } from './Projectile';
import type { CollisionSystem } from './CollisionSystem';
import type { Vec2 } from './interfaces';
import type { ArenaSize } from './config';

/**
 * Doc 3.5 step 5: `projectile.update(dt)` for each projectile. Nothing is removed yet, so a
 * projectile leaving the arena this frame can still hit in step 6 (F3).
 */
export function moveProjectiles(projectiles: readonly Projectile[], dt: number): void {
  for (const p of projectiles) p.update(dt);
}

/**
 * End of doc 3.5 step 6, after the hit check: returns (as a new array) the projectiles still
 * inside the arena + margin (F5, V7).
 */
export function removeOutsideProjectiles(projectiles: readonly Projectile[], arena: ArenaSize): Projectile[] {
  return projectiles.filter((p) => !p.isOutside(arena));
}

/**
 * Doc 3.5 step 6 / F3: swept check of the player against every projectile, using the start and
 * end positions of BOTH for this frame. The player's start is passed in (captured by the caller
 * in step 1, right after any blink); the projectile's start is `position - velocity * dt` (it moved in a straight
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
