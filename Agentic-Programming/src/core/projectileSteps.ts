import type { Player } from './Player';
import type { Projectile } from './Projectile';
import type { CollisionSystem } from './CollisionSystem';
import type { IRetargeting, ISplitting, Vec2 } from './interfaces';
import type { ArenaSize } from './config';

/**
 * Doc 3.5 step 5: `projectile.update(dt)` for each projectile. Nothing is removed yet, so a
 * projectile leaving the arena this frame can still hit in step 6 (F3).
 */
export function moveProjectiles(projectiles: readonly Projectile[], dt: number): void {
  for (const p of projectiles) p.update(dt);
}

/**
 * End of doc 3.5 step 5 (doc 2.8 Turn details): passes the player's position (after this frame's
 * movement) to every projectile that can change direction (`IRetargeting`, the Seeker star). Any turn
 * happens at the end of the frame, so this frame's movement stays a straight line; the hit check uses `lastMove`.
 */
export function retargetProjectiles(projectiles: readonly Projectile[], playerPos: Vec2): void {
  for (const p of projectiles) if (isRetargeting(p)) p.retarget(playerPos);
}

function isRetargeting(p: Projectile): p is Projectile & IRetargeting {
  return typeof (p as Partial<IRetargeting>).retarget === 'function';
}

/**
 * Doc 3.5 step 6b (v17, v19), after the hit check: returns (as a new array, order kept) the projectiles with each
 * Splitter that is due to split replaced by its two Shards (`ISplitting.takeChildren(playerPos)`), which aim at the player. A due Splitter whose
 * center is outside the arena (closed rectangle) is kept and never splits (doc 2.8 Split details); it is
 * removed normally. The new Shards have no move yet (`lastMove` is zero) and are hit-checked from the next frame.
 */
export function splitProjectiles(projectiles: readonly Projectile[], arena: ArenaSize, playerPos: Vec2): Projectile[] {
  const result: Projectile[] = [];
  for (const p of projectiles) {
    if (isSplitting(p) && centerInside(p.position, arena)) {
      const children = p.takeChildren(playerPos);
      if (children.length > 0) {
        result.push(...children);
        continue;
      }
    }
    result.push(p);
  }
  return result;
}

function isSplitting(p: Projectile): p is Projectile & ISplitting {
  return typeof (p as Partial<ISplitting>).takeChildren === 'function';
}

function centerInside(p: Vec2, arena: ArenaSize): boolean {
  return p.x >= 0 && p.x <= arena.width && p.y >= 0 && p.y <= arena.height;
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
 * in step 1, right after any blink); the projectile moved `lastMove` in a straight line during step 5
 * (any turn happens after that move, doc 2.8).
 * CollisionSystem picks the test that fits the projectile's shape (doc 2.8). Touching counts as a hit.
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
  for (const p of projectiles) {
    const move = dt > 0 ? p.lastMove : { x: 0, y: 0 };
    if (collision.sweptCircleShape(playerStart, player.position, player.radius, p.getBounds(), move)) {
      player.alive = false;
      return p;
    }
  }
  return null;
}
