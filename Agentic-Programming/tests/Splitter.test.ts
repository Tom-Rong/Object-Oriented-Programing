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
import { arenaOverlap } from './arenaOverlap';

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
  const split = splitProjectiles(list, ARENA, player.position);
  return { hit, split, kept: removeOutsideProjectiles(split, ARENA) };
}

/** Spawns one Splitter: the first rng value picks the type (ignored), the second the border point. */
function launch(target: Vec2, roll: number, speed = 180): Splitter {
  const spawner = new Spawner(ARENA, new ProjectileFactory([SPLITTER_TYPE]));
  let first = true;
  return spawner.spawn(target, speed, () => { const r = first ? 0 : roll; first = false; return r; }) as Splitter;
}

/** Any player position, for tests where the Shards' direction does not matter. */
const SOMEWHERE = { x: 640, y: 100 };

/** A Splitter at (0, 400) flying right at 180 px/s: splits after 400 px (v18). */
const make = () => new Splitter({ x: 0, y: 400 }, { x: 180, y: 0 });

describe('config (doc 2.8 v17-v19)', () => {
  it('Splitter: radius 12, 1.0x, splits after flying 400 px; Shard: radius 6, 1.2x, starts 12 px to the side', () => {
    expect(SPLITTER).toEqual({ radius: 12, speed: 1.0, splitDistance: 400 });
    expect(SHARD).toEqual({ radius: 6, speed: 1.2, sideOffset: 12 });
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
    expect(p.takeChildren(SOMEWHERE)).toEqual([]);
    p.update(0.05); // 405 px: reached in this frame, which was a straight move
    expect(p.lastMove).toEqual({ x: 9, y: 0 });
    expect(p.due).toBe(true);
    const children = p.takeChildren(SOMEWHERE);
    expect(children).toHaveLength(2);
    expect(p.due).toBe(false);
    expect(p.takeChildren(SOMEWHERE)).toEqual([]);
    p.update(1);
    expect(p.takeChildren(SOMEWHERE)).toEqual([]);
  });

  it('exactly reaching the split distance as a float sum of frames counts', () => {
    const p = new Splitter({ x: 0, y: 400 }, { x: 100, y: 0 });
    let frames = 0;
    while (!p.due && frames < 6000) { p.update(0.001); frames++; } // 0.1 px steps
    expect(frames).toBe(4000);
  });

  it('v19: the two Shards start 12 px left and right of its center (sideways to the player) and both fly straight at the player', () => {
    const p = new Splitter({ x: 100, y: 100 }, { x: 3 * 54, y: 4 * 54 }); // 270 px/s = 1.5x multiplier
    p.update(2); // at (424, 532)
    const player = { x: 424, y: 232 }; // 300 px straight up from the split point
    const [left, right] = p.takeChildren(player);
    // Toward the player is up, so on screen left is -x and right is +x.
    expect(left.position.x).toBeCloseTo(412, 9);
    expect(left.position.y).toBeCloseTo(532, 9);
    expect(right.position.x).toBeCloseTo(436, 9);
    expect(right.position.y).toBeCloseTo(532, 9);
    for (const s of [left, right]) {
      expect(s).toBeInstanceOf(Shard);
      expect(speedOf(s)).toBeCloseTo(180 * 1.5 * 1.2, 9);
      const to = { x: player.x - s.position.x, y: player.y - s.position.y };
      expect(s.velocity.x * to.y - s.velocity.y * to.x).toBeCloseTo(0, 6); // on the line to the player
      expect(s.velocity.x * to.x + s.velocity.y * to.y).toBeGreaterThan(0); // toward it
      expect(s.lastMove).toEqual({ x: 0, y: 0 }); // no move yet
    }
    expect(left.velocity.x).toBeGreaterThan(0); // they converge
    expect(right.velocity.x).toBeLessThan(0);
    expect(p.shardSpeed).toBeCloseTo(324, 9);
  });

  it('v19: the player behind the Splitter: the Shards turn back toward the player', () => {
    const p = make();
    p.update(5); // at (900, 400), flying right
    const player = { x: 100, y: 400 };
    for (const s of p.takeChildren(player)) {
      expect(s.position.x).toBeCloseTo(900, 9);
      expect(Math.abs(s.position.y - 400)).toBeCloseTo(12, 9);
      const to = { x: player.x - s.position.x, y: player.y - s.position.y };
      const len = Math.hypot(to.x, to.y);
      expect(s.velocity.x).toBeCloseTo((to.x / len) * 216, 9);
      expect(s.velocity.y).toBeCloseTo((to.y / len) * 216, 9);
    }
  });

  it.each([
    ['exactly at the split point', { x: 0, y: 0 }],
    ['11.9 px away', { x: 0, y: 11.9 }],
    ['exactly 12 px away', { x: -12, y: 0 }],
    ['not finite', { x: NaN, y: NaN }],
  ])('v19: player %s: both keep the Splitter direction, 12 px either side of it', (_n, offset) => {
    const p = make();
    p.update(5); // at (900, 400), flying right
    const [left, right] = p.takeChildren({ x: 900 + offset.x, y: 400 + offset.y });
    expect(left.position).toEqual({ x: 900, y: 388 }); // flying right, left is up on screen
    expect(right.position).toEqual({ x: 900, y: 412 });
    for (const s of [left, right]) {
      expect(s.velocity.x).toBeCloseTo(216, 9);
      expect(s.velocity.y).toBeCloseTo(0, 9);
    }
  });

  it('v19: 12.01 px away the Shards already aim at the player', () => {
    const p = make();
    p.update(5);
    const [left] = p.takeChildren({ x: 900, y: 400 - 12.01 });
    expect(left.velocity.y).toBeLessThan(0);
    expect(left.velocity.x).toBeGreaterThan(0);
  });

  it('a long frame past the split distance splits at the end of that frame, from where it is then', () => {
    const p = make();
    p.update(6); // 1080 px
    expect(p.due).toBe(true);
    const [left, right] = p.takeChildren(SOMEWHERE);
    expect((left.position.x + right.position.x) / 2).toBeCloseTo(1080, 9); // either side of where it is then
    expect((left.position.y + right.position.y) / 2).toBeCloseTo(400, 9);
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
    const out = splitProjectiles(list, ARENA, SOMEWHERE);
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
    expect(splitProjectiles([p], ARENA, SOMEWHERE)).toEqual([p]);
  });

  it('reaching the arena edge before the split distance: it never splits and is removed normally', () => {
    const p = new Splitter({ x: 1000, y: 400 }, { x: 180, y: 0 }); // would split at x = 1400
    let list: Projectile[] = [p];
    let frames = 0;
    while (list.length && frames < 200) {
      moveProjectiles(list, DT);
      list = splitProjectiles(list, ARENA, SOMEWHERE);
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
    expect(splitProjectiles([p], ARENA, SOMEWHERE).map((q) => q.kind)).toEqual(['shard', 'shard']);
  });

  it('v19: a Shard that starts up to 12 px outside the arena is kept, enters and reaches the player', () => {
    const p = new Splitter({ x: W - 400, y: 400 }, { x: 400, y: 0 });
    p.update(1); // center at x = W exactly
    const player = new Player({ x: W - 14, y: 100 }); // toward it is up, so right is +x: one Shard starts at x = W + 12
    const shards = splitProjectiles([p], ARENA, player.position);
    const xs = shards.map((q) => q.position.x).sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(W - 12, 0); // the player is almost straight above
    expect(xs[1]).toBeCloseTo(W + 12, 0);
    expect(xs[1]).toBeGreaterThan(W + 11.9);
    expect(removeOutsideProjectiles(shards, ARENA)).toEqual(shards);
    for (const s of shards) {
      const alone = new Player({ ...player.position });
      let list: Projectile[] = [s];
      let hit: Projectile | null = null;
      let entered = false;
      for (let i = 0; i < 200 && !hit && list.length; i++) {
        const r = frame(alone, list);
        entered ||= arenaOverlap(s) > 0;
        hit = r.hit;
        list = r.kept;
      }
      expect(entered).toBe(true);
      expect(hit).toBe(s);
    }
  });

  it('a due Splitter outside the arena that is skipped is not due any more after its next move', () => {
    const p = new Splitter({ x: W, y: 400 }, { x: 250, y: 0 });
    p.update(1.7); // 425 px: due, at x = W + 425
    expect(p.due).toBe(true);
    expect(splitProjectiles([p], ARENA, SOMEWHERE)).toEqual([p]);
    p.position = { x: 640, y: 400 }; // even if it were inside again (tests only)
    p.update(0.05);
    expect(p.due).toBe(false);
    expect(splitProjectiles([p], ARENA, SOMEWHERE)).toEqual([p]);
  });

  it('Shards fly straight until they are fully outside (+ 20 px), then are removed', () => {
    const p = make();
    let list: Projectile[] = [p];
    let frames = 0;
    let shards: Projectile[] = [];
    let velocities: Vec2[] = [];
    while (list.length && frames < 400) {
      moveProjectiles(list, DT);
      list = splitProjectiles(list, ARENA, SOMEWHERE);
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
      expect(q.isOutside(ARENA)).toBe(true);
      expect(q.position.y + 6).toBeLessThan(-20); // aimed up toward (640, 100) from the split point (405, 400)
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

  it('a Shard kills a still player close to the split point, also while stunned or immune', () => {
    for (const wait of [-1, 0, 1.0]) {
      const spot = { x: 405, y: 360 }; // 40 px from the split point: out of the Splitter's reach (12 + 14), inside a Shard's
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

  it.each([
    ['40 px above', { x: 405, y: 360 }],
    ['100 px above', { x: 405, y: 300 }],
    ['250 px above', { x: 405, y: 150 }],
    ['380 px below', { x: 405, y: 780 }],
    ['behind, near the start', { x: 100, y: 300 }],
    ['far ahead and below', { x: 1200, y: 700 }],
    ['a corner', { x: 14, y: 14 }],
  ])('v19: a still player %s (off the Splitter path) is hit by each of the two Shards', (_n, spot) => {
    // The Splitter flies along y = 400 and splits at (405, 400); every spot is more than 12 + 14 px from that path.
    const split = splitProjectiles((() => { const p = make(); p.update(2.25); return [p]; })(), ARENA, spot);
    expect(split.map((q) => q.kind)).toEqual(['shard', 'shard']);
    for (const s of split) {
      const player = new Player(spot);
      let list: Projectile[] = [s];
      let hit: Projectile | null = null;
      for (let i = 0; i < 400 && !hit && list.length; i++) {
        const r = frame(player, list);
        hit = r.hit;
        list = r.kept;
      }
      expect(hit).toBe(s);
    }
  });

  it('v19: a still player beside the path is killed in a full run (Splitter, split, Shards)', () => {
    const player = new Player({ x: 405, y: 150 });
    let list: Projectile[] = [make()];
    let hit: Projectile | null = null;
    for (let i = 0; i < 400 && !hit && list.length; i++) {
      const r = frame(player, list);
      hit = r.hit;
      list = r.kept;
    }
    expect(hit?.kind).toBe('shard');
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
          const split = splitProjectiles(list, ARENA, target); // the still player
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
