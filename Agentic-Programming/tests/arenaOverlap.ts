import type { Projectile } from '../src/core/Projectile';
import { ARENA } from '../src/core/config';

const distToArena = (x: number, y: number) => Math.hypot(
  Math.max(0, -x, x - ARENA.width),
  Math.max(0, -y, y - ARENA.height),
);

/** How far the projectile's exact hit shape reaches into the arena; > 0 means it overlaps. */
export function arenaOverlap(p: Projectile): number {
  const b = p.getBounds();
  if (b.kind === 'circle') return b.r - distToArena(b.x, b.y);
  // The distance to a rectangle is convex along a line, so this search finds the smallest one.
  const at = (t: number) => distToArena(b.ax + (b.bx - b.ax) * t, b.ay + (b.by - b.ay) * t);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (at(m1) <= at(m2)) hi = m2;
    else lo = m1;
  }
  return b.r - Math.min(at(0), at(1), at((lo + hi) / 2));
}
