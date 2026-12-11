import { Projectile } from '../src/core/Projectile';
import { Hazard } from '../src/core/Hazard';
import { Splitter } from '../src/core/projectiles/Splitter';
import { Shard } from '../src/core/projectiles/Shard';
import { LAUNCHABLE_TYPES, ProjectileFactory } from '../src/core/ProjectileFactory';
import { Spawner } from '../src/core/Spawner';
import { Player } from '../src/core/Player';
import { StunWall } from '../src/core/StunWall';
import { CollisionSystem } from '../src/core/CollisionSystem';
import {
  moveProjectiles, removeOutsideProjectiles, resolveProjectileHit, retargetProjectiles, splitProjectiles,
} from '../src/core/projectileSteps';
import { ARENA, SHARD, SPLITTER } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';
import { seededRng } from './helpers';

const cs = new CollisionSystem();
const W = ARENA.width;
const H = ARENA.height;
const DT = 0.05;
const SPLITTER_TYPE = LAUNCHABLE_TYPES[5];
const speedOf = (p: Projectile) => Math.hypot(p.velocity.x, p.velocity.y);
const centerInside = (p: Vec2) => p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H;

/** One frame of doc 3.5 steps 5-6 (with 5b and 6b) for a player standing at `player.position`. */
function frame(player: Player, list: Projectile[], dt = DT) {
  const start = { ...player.position };
  moveProjectiles(list, dt);
  retargetProjectiles(list, player.position);
  const hit = resolveProjectileHit(player, start, list, dt, cs);
  const split = splitProjectiles(list, ARENA);
  return { hit, split, kept: removeOutsideProjectiles(split, ARENA) };
}

/** Spawns one Splitter: the first rng value picks the type (ignored), the second the border point. */
function launch(target: Vec2, roll: number, speed = 180): Splitter {
  const spawner = new Spawner(ARENA, new ProjectileFactory([SPLITTER_TYPE]));
  let first = true;
  return spawner.spawn(target, speed, () => { const r = first ? 0 : roll; first = false; return r; }) as Splitter;
}

/** A Splitter at (0, 400) flying right at 180 px/s: splits after 400 px (v18). */
const make = () => new Splitter({ x: 0, y: 400 }, { x: 180, y: 0 });

describe('config (doc 2.8 v17, v18)', () => {
  it('Splitter: radius 12, 1.0x, splits after flying 400 px; Shard: radius 6, 1.2x', () => {
    expect(SPLITTER).toEqual({ radius: 12, speed: 1.0, splitDistance: 400 });
    expect(SHARD).toEqual({ radius: 6, speed: 1.2 });
  });
});

describe('Splitter and Shard shapes (doc 2.8, V15)', () => {
  it('Splitter: lethal circle of radius 12 (reach 12), kind splitter, speed 1.0x, can split', () => {
    const p = make();
    expect(p).toBeInstanceOf(Hazard);
    expect(p.lethal).toBe(true);
    expect(p.kind).toBe('splitter');
    expect(p.getBounds()).toEqual({ kind: 'circle', x: 0, y: 400, r: 12 });
    expect(p.reach).toBe(12);
    expect(typeof p.takeChildren).toBe('function');
    expect(SPLITTER_TYPE.speed).toBe(1.0);
    expect(speedOf(launch({ x: 640, y: 400 }, 0.3))).toBeCloseTo(180, 9);
  });

  it('Shard: lethal circle of radius 6 (reach 6), kind shard, never splits or retargets', () => {
    const s = new Shard({ x: 5, y: 6 }, { x: 0, y: 216 });
    expect(s).toBeInstanceOf(Hazard);
    expect(s.lethal).toBe(true);
    expect(s.kind).toBe('shard');
    expect(s.getBounds()).toEqual({ kind: 'circle', x: 5, y: 6, r: 6 });
    expect(s.reach).toBe(6);
    expect('takeChildren' in s).toBe(false);
    expect('retarget' in s).toBe(false);
  });

  it('the Shard is not a launchable type (it only comes from a Splitter)', () => {
    for (const t of LAUNCHABLE_TYPES) {
      expect(t.build({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 100, y: 0 }).kind).not.toBe('shard');
    }
  });
});

describe('Split details (doc 2.8 v17)', () => {
  it('v18: splits after flying 400 px from its start, whatever the aim point or the player position', () => {
    const rng = seededRng(61);
    for (let i = 0; i < 200; i++) {
      const target = i % 4 === 0 ? { x: 14, y: 14 } : { x: 14 + rng() * (W - 28), y: 14 + rng() * (H - 28) };
      const p = launch(target, rng());
      const start = { ...p.position };
      const step = 0.01;
      let flown = 0;
      while (!p.due && flown < 2000) { p.update(step); flown += speedOf(p) * step; }
      expect(flown).toBeGreaterThanOrEqual(400 - 1e-6);
      expect(flown).toBeLessThan(400 + speedOf(p) * step + 1e-6);
      expect(Math.hypot(p.position.x - start.x, p.position.y - start.y)).toBeCloseTo(flown, 6);
    }
  });

  it('not due before the split distance; due in the frame that reaches it; children only once', () => {
    const p = make();
    p.update(2.2); // 396 px
    expect(p.due).toBe(false);
    expect(p.takeChildren()).toEqual([]);
    p.update(0.05); // 405 px: reached in this frame, which was a straight move
    expect(p.lastMove).toEqual({ x: 9, y: 0 });
    expect(p.due).toBe(true);
    const children = p.takeChildren();
    expect(children).toHaveLength(2);
    expect(p.due).toBe(false);
    expect(p.takeChildren()).toEqual([]);
    p.update(1);
    expect(p.takeChildren()).toEqual([]);
  });

  it('exactly reaching the split distance as a float sum of frames counts', () => {
    const p = new Splitter({ x: 0, y: 400 }, { x: 100, y: 0 });
    let frames = 0;
    while (!p.due && frames < 6000) { p.update(0.001); frames++; } // 0.1 px steps
    expect(frames).toBe(4000);
  });

  it('the two Shards start at its center, 90 degrees left and right of its direction, at 1.2x base x its multiplier', () => {
    const p = new Splitter({ x: 100, y: 100 }, { x: 3 * 54, y: 4 * 54 }); // 270 px/s = 1.5x multiplier
    p.update(2);
    const [left, right] = p.takeChildren();
    for (const s of [left, right]) {
      expect(s).toBeInstanceOf(Shard);
      expect(s.position).toEqual(p.position);
      expect(s.position).not.toBe(p.position);
      expect(speedOf(s)).toBeCloseTo(180 * 1.5 * 1.2, 9);
      expect(s.velocity.x * p.velocity.x + s.velocity.y * p.velocity.y).toBeCloseTo(0, 9); // at a right angle
      expect(s.lastMove).toEqual({ x: 0, y: 0 }); // no move yet
    }
    // y points down: flying down-right (3, 4), left is up-right (4, -3) and right is down-left (-4, 3).
    expect(left.velocity.x).toBeCloseTo(4 * 64.8, 9);
    expect(left.velocity.y).toBeCloseTo(-3 * 64.8, 9);
    expect(right.velocity.x).toBeCloseTo(-4 * 64.8, 9);
    expect(right.velocity.y).toBeCloseTo(3 * 64.8, 9);
    expect(p.shardSpeed).toBeCloseTo(324, 9);
  });

  it('flying right on screen: the left Shard flies up, the right one down', () => {
    const p = make();
    p.update(5);
    const [left, right] = p.takeChildren();
    expect(left.velocity.x).toBeCloseTo(0, 9);
    expect(left.velocity.y).toBeCloseTo(-216, 9);
    expect(right.velocity.y).toBeCloseTo(216, 9);
  });

  it('a long frame past the split distance splits at the end of that frame, from where it is then', () => {
    const p = make();
    p.update(6); // 1080 px
    expect(p.due).toBe(true);
    const [left] = p.takeChildren();
    expect(left.position).toEqual({ x: 1080, y: 400 });
  });

  it('zero or negative dt does not move it or make it due', () => {
    const p = new Splitter({ x: 0, y: 400 }, { x: 180, y: 0 });
    p.update(0);
    p.update(-1);
    expect(p.position).toEqual({ x: 0, y: 400 });
    expect(p.due).toBe(false);
  });
});

describe('splitProjectiles (doc 3.5 step 6b)', () => {
  it('replaces a due Splitter with its two Shards in its place; others are untouched', () => {
    const bolt = new Projectile({ x: 10, y: 10 }, { x: 180, y: 0 });
    const p = make();
    const later = new Projectile({ x: 20, y: 20 }, { x: 180, y: 0 });
    p.update(5);
    const list = [bolt, p, later];
    const out = splitProjectiles(list, ARENA);
    expect(out).toHaveLength(4);
    expect(out[0]).toBe(bolt);
    expect(out[1].kind).toBe('shard');
    expect(out[2].kind).toBe('shard');
    expect(out[3]).toBe(later);
    expect(list).toEqual([bolt, p, later]); // a new array
  });

  it('a Splitter that is not due is kept', () => {
    const p = make();
    p.update(1);
    expect(splitProjectiles([p], ARENA)).toEqual([p]);
  });

  it('reaching the arena edge before the split distance: it never splits and is removed normally', () => {
    const p = new Splitter({ x: 1000, y: 400 }, { x: 180, y: 0 }); // would split at x = 1400
    let list: Projectile[] = [p];
    let frames = 0;
    while (list.length && frames < 200) {
      moveProjectiles(list, DT);
      list = splitProjectiles(list, ARENA);
      expect(list).toEqual([p]);
      list = removeOutsideProjectiles(list, ARENA);
      frames++;
    }
    expect(list).toEqual([]);
    expect(p.position.x - 12).toBeGreaterThan(W + 20); // fully outside when removed
  });

  it('the center exactly on the arena edge counts as inside', () => {
    const p = new Splitter({ x: W - 400, y: 400 }, { x: 400, y: 0 });
    p.update(1); // center at x = W exactly
    expect(p.due).toBe(true);
    expect(splitProjectiles([p], ARENA).map((q) => q.kind)).toEqual(['shard', 'shard']);
  });

  it('a due Splitter outside the arena that is skipped is not due any more after its next move', () => {
    const p = new Splitter({ x: W, y: 400 }, { x: 250, y: 0 });
    p.update(1.7); // 425 px: due, at x = W + 425
    expect(p.due).toBe(true);
    expect(splitProjectiles([p], ARENA)).toEqual([p]);
    p.position = { x: 640, y: 400 }; // even if it were inside again (tests only)
    p.update(0.05);
    expect(p.due).toBe(false);
    expect(splitProjectiles([p], ARENA)).toEqual([p]);
  });

  it('Shards fly straight until they are fully outside (+ 20 px), then are removed', () => {
    const p = make();
    let list: Projectile[] = [p];
    let frames = 0;
    let shards: Projectile[] = [];
    let velocities: Vec2[] = [];
    while (list.length && frames < 400) {
      moveProjectiles(list, DT);
      list = splitProjectiles(list, ARENA);
      if (!shards.length && list.length === 2) {
        shards = [...list];
        velocities = shards.map((q) => ({ ...q.velocity }));
      }
      list = removeOutsideProjectiles(list, ARENA);
      frames++;
    }
    expect(list).toEqual([]);
    expect(shards).toHaveLength(2);
    shards.forEach((q, i) => {
      expect(q.velocity).toEqual(velocities[i]); // never turned
      expect(q.position.x).toBeCloseTo(405, 6); // split at the end of the frame that reached 400 px, then straight up or down
      expect(q.position.y + 6 < -20 || q.position.y - 6 > H + 20).toBe(true);
      expect(speedOf(q)).toBeCloseTo(216, 9);
    });
  });
});

describe('Splitter hits (V17)', () => {
  it('the split frame checks the Splitter\'s own move first: a player on that move is hit by the Splitter', () => {
    const p = make();
    p.update(2.2); // x = 396
    const player = new Player({ x: 403, y: 400 + 12 + 14 }); // touched during this frame's move (396 -> 405)
    const r = frame(player, [p]);
    expect(r.hit).toBe(p);
    expect(r.split.map((q) => q.kind)).toEqual(['shard', 'shard']);
  });

  it('new Shards are not hit-checked in the split frame, only from the next frame on', () => {
    const p = make();
    p.update(2.2);
    // Beside the split point, closer than 6 + 14 to the Shards' start, out of reach of the Splitter's move.
    const player = new Player({ x: 405, y: 400 - 12 - 14 - 0.5 });
    const first = frame(player, [p]);
    expect(first.hit).toBeNull();
    expect(player.alive).toBe(true);
    const second = frame(player, first.kept);
    expect(second.hit?.kind).toBe('shard');
  });

  it('a Shard kills a still player standing on its path, also while stunned or immune', () => {
    for (const wait of [-1, 0, 1.0]) {
      const spot = { x: 405, y: 150 };
      const player = new Player(spot);
      if (wait >= 0) {
        player.applyStun(new StunWall(spot));
        player.update(wait);
      }
      let list: Projectile[] = [make()];
      let hit: Projectile | null = null;
      for (let i = 0; i < 400 && !hit && list.length; i++) {
        const r = frame(player, list);
        hit = r.hit;
        list = r.kept;
      }
      expect(hit?.kind).toBe('shard');
      expect(player.alive).toBe(false);
    }
  });

  it('a Shard at 20000 px/s cannot tunnel', () => {
    const player = new Player({ x: 640, y: 400 });
    const s = new Shard({ x: 140, y: 400 }, { x: 20000, y: 0 });
    expect(frame(player, [s]).hit).toBe(s);
  });
});

describe('Splitter paths (V16, F5, F8)', () => {
  it('from every part of the border and toward many places: enters, splits once inside or leaves whole, all removed', () => {
    const rng = seededRng(51);
    const targets = [{ x: 640, y: 400 }, { x: 14, y: 14 }, { x: W - 14, y: H - 14 }, { x: 640, y: 14 }, { x: 14, y: 400 }];
    let splitCount = 0;
    let wholeCount = 0;
    for (let i = 0; i <= 200; i++) {
      for (const target of [...targets, { x: 14 + rng() * (W - 28), y: 14 + rng() * (H - 28) }]) {
        const speed = 180 + rng() * 270;
        const p = launch(target, i / 200, speed);
        let list: Projectile[] = [p];
        let t = 0;
        let splits = 0;
        let entered = false;
        while (list.length) {
          const before = new Map(list.map((q) => [q, { ...q.position }]));
          moveProjectiles(list, DT);
          for (const q of list) { // every projectile moves every frame (F8)
            const b = before.get(q)!;
            expect(Math.hypot(q.position.x - b.x, q.position.y - b.y)).toBeCloseTo(speedOf(q) * DT, 6);
          }
          entered ||= centerInside(p.position);
          const split = splitProjectiles(list, ARENA);
          if (!split.includes(p) && list.includes(p)) {
            splits++;
            expect(centerInside(p.position)).toBe(true);
            for (const s of split) expect(speedOf(s)).toBeCloseTo(speed * 1.2, 6);
          }
          const kept = removeOutsideProjectiles(split, ARENA);
          for (const q of split) {
            if (kept.includes(q)) continue;
            expect(q.isOutside(ARENA)).toBe(true);
            if (q === p) expect(entered).toBe(true); // never removed before it has entered
          }
          list = kept;
          t += DT;
          expect(t).toBeLessThan(30);
        }
        expect(splits).toBeLessThanOrEqual(1);
        if (splits) splitCount++;
        else wholeCount++;
      }
    }
    expect(splitCount).toBeGreaterThan(300); // targets near an edge or corner often leave first
    expect(wholeCount).toBeGreaterThan(0); // some aim points near the far side leave before 250 px more
  });
});
