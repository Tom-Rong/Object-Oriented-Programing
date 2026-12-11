import type { Projectile } from '../src/core/Projectile';
import type { Crescent } from '../src/core/projectiles/Crescent';
import type { SeekerStar } from '../src/core/projectiles/SeekerStar';
import type { Splitter } from '../src/core/projectiles/Splitter';
import { Spawner } from '../src/core/Spawner';
import { DifficultyManager } from '../src/core/DifficultyManager';
import { Player } from '../src/core/Player';
import { CollisionSystem } from '../src/core/CollisionSystem';
import {
  moveProjectiles, removeOutsideProjectiles, resolveProjectileHit, retargetProjectiles, splitProjectiles,
} from '../src/core/projectileSteps';
import { ARENA, PLAYER, PROJECTILE } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';
import { seededRng } from './helpers';

/**
 * V17 (item 10 extra test, doc section 5): the swept hit check of doc 3.5 step 6 compared with a brute-force
 * check, over mixed runs of all six types, with extra probe players around every turn frame (Crescent,
 * Seeker star), split frame (Splitter) and first frame of a new Shard.
 *
 * Brute force: the frame's real start and end positions of the projectile (recorded around step 5, so the
 * check does not trust `lastMove`) and of the player, sampled at many points in time; the distance from the
 * player's center to the exact hit shape is compared with the player's radius.
 */
const cs = new CollisionSystem();
const W = ARENA.width;
const H = ARENA.height;
const SAMPLES = 2000;
/** Results closer than this to the touching distance are not compared (sampling error is far smaller). */
const BAND = 0.05;

type Special = 'crescent turn' | 'seeker turn' | 'split' | 'new shard';

function distToSegment(p: Vec2, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / len2)) : 0;
  return Math.hypot(p.x - (ax + dx * t), p.y - (ay + dy * t));
}

/** Smallest (distance to the hit shape - player radius) during the frame, by sampling. */
function bruteGap(pStart: Vec2, pEnd: Vec2, p: Projectile, projStart: Vec2): number {
  const b = p.getBounds();
  const back = { x: projStart.x - p.position.x, y: projStart.y - p.position.y }; // end -> start of the frame
  let best = Infinity;
  for (let i = 0; i <= SAMPLES; i++) {
    const s = i / SAMPLES;
    const player = { x: pStart.x + (pEnd.x - pStart.x) * s, y: pStart.y + (pEnd.y - pStart.y) * s };
    const ox = back.x * (1 - s);
    const oy = back.y * (1 - s);
    const d = b.kind === 'circle'
      ? Math.hypot(player.x - (b.x + ox), player.y - (b.y + oy)) - b.r
      : b.kind === 'capsule'
        ? distToSegment(player, b.ax + ox, b.ay + oy, b.bx + ox, b.by + oy) - b.r
        : Infinity;
    best = Math.min(best, d - PLAYER.radius);
  }
  return best;
}

interface Stats { checked: number; hits: number; misses: number; special: Record<Special, { frames: number; hits: number; misses: number }> }

function newStats(): Stats {
  const s = () => ({ frames: 0, hits: 0, misses: 0 });
  return { checked: 0, hits: 0, misses: 0, special: { 'crescent turn': s(), 'seeker turn': s(), split: s(), 'new shard': s() } };
}

/** Compares the swept check with brute force for one player move and one projectile. */
function compare(pStart: Vec2, pEnd: Vec2, p: Projectile, projStart: Vec2, dt: number, stats: Stats, special: Special | null) {
  const player = new Player(pEnd);
  const swept = resolveProjectileHit(player, pStart, [p], dt, cs) === p;
  // Far away: no need to sample.
  const move = Math.hypot(p.position.x - projStart.x, p.position.y - projStart.y) + Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y);
  const far = Math.hypot(pEnd.x - p.position.x, pEnd.y - p.position.y) - p.reach - PLAYER.radius - move;
  if (far > 1) {
    if (swept) throw new Error(`false hit far away: ${p.kind}`);
    return;
  }
  const gap = bruteGap(pStart, pEnd, p, projStart);
  if (Math.abs(gap) <= BAND) return;
  const brute = gap < 0;
  if (swept !== brute) {
    throw new Error(`${p.kind} ${special ?? ''}: swept ${swept}, brute force gap ${gap.toFixed(3)} px`);
  }
  stats.checked++;
  if (brute) stats.hits++;
  else stats.misses++;
  if (special) {
    if (brute) stats.special[special].hits++;
    else stats.special[special].misses++;
  }
}

/** Probe players around a projectile's move in a special frame: about half of them touch it. */
function probe(p: Projectile, projStart: Vec2, dt: number, rng: () => number, stats: Stats, special: Special) {
  stats.special[special].frames++;
  for (let i = 0; i < 24; i++) {
    const s = rng();
    const at = { x: projStart.x + (p.position.x - projStart.x) * s, y: projStart.y + (p.position.y - projStart.y) * s };
    const a = rng() * Math.PI * 2;
    const d = rng() * (p.reach + PLAYER.radius + 6);
    // A real player is always inside the arena (Player clamps), also next to a Crescent turning outside it.
    const end = clamp({ x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d });
    const still = rng() < 0.3;
    const b = rng() * Math.PI * 2;
    const step = still ? 0 : rng() * PLAYER.speed * dt;
    const start = clamp({ x: end.x - Math.cos(b) * step, y: end.y - Math.sin(b) * step });
    compare(start, end, p, projStart, dt, stats, special);
  }
}

function clamp(p: Vec2): Vec2 {
  const r = PLAYER.radius;
  return { x: Math.min(W - r, Math.max(r, p.x)), y: Math.min(H - r, Math.max(r, p.y)) };
}

/** A run of doc 3.5 steps 2-6b with a wandering player; every projectile is compared every frame. */
function run(seed: number, from: number, seconds: number, stats: Stats) {
  const rng = seededRng(seed);
  const probeRng = seededRng(seed + 1000);
  const spawner = new Spawner(ARENA);
  const difficulty = new DifficultyManager();
  const player = new Player({ x: 640, y: 400 });
  let list: Projectile[] = [];
  const fresh = new Set<Projectile>(); // Shards that have not moved yet
  let t = 0;
  for (let f = 0; t < seconds; f++) {
    const dt = rng() < 0.2 ? 0.05 : 0.008 + rng() * 0.042;
    t += dt;
    if (f % 30 === 0) player.setTarget({ x: rng() * W, y: rng() * H });
    const pStart = { ...player.position };
    player.update(dt);
    const interval = difficulty.spawnInterval(from + t);
    let due = spawner.update(dt, interval);
    while (due) {
      list.push(spawner.spawn(player.position, PROJECTILE.baseSpeed * difficulty.speedMultiplier(from + t), rng));
      due = spawner.update(0, interval);
    }
    const starts = new Map(list.map((p) => [p, { ...p.position }]));
    const before = new Map(list.map((p) => [p, {
      crescent: (p as Crescent).turned === true,
      seeker: (p as SeekerStar).decided === true,
    }]));
    moveProjectiles(list, dt);
    retargetProjectiles(list, player.position);
    for (const p of list) {
      const start = starts.get(p)!;
      const was = before.get(p)!;
      let special: Special | null = null;
      if (p.kind === 'crescent' && !was.crescent && (p as Crescent).turned) special = 'crescent turn';
      if (p.kind === 'seeker' && !was.seeker && (p as SeekerStar).turned) special = 'seeker turn';
      if (p.kind === 'splitter' && (p as Splitter).due && p.position.x >= 0 && p.position.x <= W && p.position.y >= 0 && p.position.y <= H) special = 'split';
      if (fresh.has(p)) special = 'new shard';
      compare(pStart, player.position, p, start, dt, stats, special);
      if (special) probe(p, start, dt, probeRng, stats, special);
    }
    fresh.clear();
    const split = splitProjectiles(list, ARENA, player.position);
    for (const p of split) if (!starts.has(p)) fresh.add(p);
    list = removeOutsideProjectiles(split, ARENA);
  }
}

describe('hit check vs brute force over turn and split frames (V17, F3, doc section 5 item 10)', () => {
  it('mixed runs of all six types, 0-60 s and at the cap, with a wandering player and probes at every turn and split', () => {
    const stats = newStats();
    for (const seed of [1, 2]) {
      run(seed, 0, 60, stats);
      run(seed + 10, 420, 30, stats); // at the cap and floor (v20: from 420 s)
    }
    expect(stats.checked).toBeGreaterThan(5000);
    for (const [name, s] of Object.entries(stats.special)) {
      expect(s.frames, name).toBeGreaterThan(20);
      expect(s.hits, name).toBeGreaterThan(50);
      expect(s.misses, name).toBeGreaterThan(50);
    }
  }, 60000);
});
