import { Spawner } from '../src/core/Spawner';
import { DifficultyManager } from '../src/core/DifficultyManager';
import type { Projectile } from '../src/core/Projectile';
import { moveProjectiles, removeOutsideProjectiles, retargetProjectiles, splitProjectiles } from '../src/core/projectileSteps';
import { PROJECTILE } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';
import { arenaOverlap } from './arenaOverlap';
import { seededRng } from './helpers';

const DT = 1 / 60;

/**
 * One run from difficulty time `from` for `seconds`. Returns the longest time with nothing overlapping
 * the arena after the first arrival, the longest time from spawn to first overlap, and the number of
 * empty gaps and spawns over the limits (2.0 s, 1.0 s).
 */
export function simulatePace(seed: number, from: number, seconds: number, playerAt: (t: number, rng: () => number) => Vec2) {
  const rng = seededRng(seed);
  const spawner = new Spawner();
  const difficulty = new DifficultyManager();
  let list: Projectile[] = [];
  const bornAt = new Map<number, number>(); // not entered yet: id -> spawn time
  let player: Vec2 | null = null; // where the (still) player stands since the last spawn
  let arrived = false;
  let empty = 0;
  const r = { maxEmpty: 0, maxEntry: 0, longGaps: 0, lateEntries: 0, spawned: 0, gone: 0 };
  for (let t = 0; t < seconds; t += DT) {
    const interval = difficulty.spawnInterval(from + t);
    let due = spawner.update(DT, interval);
    while (due) {
      const speed = PROJECTILE.baseSpeed * difficulty.speedMultiplier(from + t);
      player = playerAt(t, rng);
      const p = spawner.spawn(player, speed, rng);
      bornAt.set(p.id, t);
      list.push(p);
      r.spawned++;
      due = spawner.update(0, interval);
    }
    moveProjectiles(list, DT);
    if (player) retargetProjectiles(list, player); // the Seeker star turns toward it (doc 2.8)
    list = splitProjectiles(list, { width: 1280, height: 800 }, player ?? { x: 640, y: 400 }); // step 6b: Shards aim at the still player
    let overlapping = false;
    for (const p of list) {
      if (arenaOverlap(p) <= 1e-9) continue;
      overlapping = true;
      const born = bornAt.get(p.id);
      if (born === undefined) continue;
      bornAt.delete(p.id);
      const entry = t + DT - born;
      r.maxEntry = Math.max(r.maxEntry, entry);
      if (entry > 1.0 + 1e-9) r.lateEntries++;
    }
    const kept = removeOutsideProjectiles(list, { width: 1280, height: 800 });
    for (const p of list) if (!kept.includes(p) && bornAt.has(p.id)) r.gone++; // removed before entering
    list = kept;
    if (overlapping) {
      arrived = true;
      empty = 0;
    } else if (arrived) {
      const before = empty;
      empty += DT;
      r.maxEmpty = Math.max(r.maxEmpty, empty);
      if (before <= 2.0 + 1e-9 && empty > 2.0 + 1e-9) r.longGaps++;
    }
  }
  return r;
}
