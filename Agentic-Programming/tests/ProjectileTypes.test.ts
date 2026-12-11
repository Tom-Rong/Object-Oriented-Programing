import { Projectile } from '../src/core/Projectile';
import { Lance } from '../src/core/projectiles/Lance';
import { Wave } from '../src/core/projectiles/Wave';
import { Hazard } from '../src/core/Hazard';
import { LAUNCHABLE_TYPES, ProjectileFactory } from '../src/core/ProjectileFactory';
import { Spawner } from '../src/core/Spawner';
import { Player } from '../src/core/Player';
import { StunWall } from '../src/core/StunWall';
import { CollisionSystem } from '../src/core/CollisionSystem';
import { DifficultyManager } from '../src/core/DifficultyManager';
import {
  moveProjectiles, removeOutsideProjectiles, resolveProjectileHit, retargetProjectiles, splitProjectiles,
} from '../src/core/projectileSteps';
import { ARENA, PROJECTILE } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';
import { arenaOverlap } from './arenaOverlap';
import { simulatePace } from './paceSimulation';
import { seededRng } from './helpers';

const cs = new CollisionSystem();
const DT = 0.05;
const W = ARENA.width;
const H = ARENA.height;

/** The box around a projectile's real hit shape. */
function box(p: Projectile) {
  const b = p.getBounds();
  if (b.kind === 'circle') return { x0: b.x - b.r, y0: b.y - b.r, x1: b.x + b.r, y1: b.y + b.r };
  return {
    x0: Math.min(b.ax, b.bx) - b.r, y0: Math.min(b.ay, b.by) - b.r,
    x1: Math.max(b.ax, b.bx) + b.r, y1: Math.max(b.ay, b.by) + b.r,
  };
}

/** True when the real hit shape is past the arena + 20 px. */
function fullyOut(p: Projectile): boolean {
  const { x0, y0, x1, y1 } = box(p);
  return x1 < -20 || y1 < -20 || x0 > W + 20 || y0 > H + 20;
}

describe('shapes (doc 2.8, V15)', () => {
  it('Lance: 100 x 10 including the round ends, points along its path, tip at b', () => {
    const p = new Lance({ x: 640, y: 400 }, { x: 270, y: 0 });
    expect(p.getBounds()).toEqual({ kind: 'capsule', ax: 595, ay: 400, bx: 685, by: 400, r: 5 });
    expect(box(p)).toEqual({ x0: 590, y0: 395, x1: 690, y1: 405 });
    expect(p.reach).toBe(50);
  });

  it('Wave: 160 x 16 including the round ends, lies across its path', () => {
    const p = new Wave({ x: 640, y: 400 }, { x: 216, y: 0 });
    expect(p.getBounds()).toEqual({ kind: 'capsule', ax: 640, ay: 328, bx: 640, by: 472, r: 8 });
    expect(box(p)).toEqual({ x0: 632, y0: 320, x1: 648, y1: 480 });
    expect(p.reach).toBe(80);
  });

  it('diagonal paths: Lance is parallel to the path, Wave at a right angle', () => {
    const v = { x: 3 * 40, y: -4 * 40 };
    const l = new Lance({ x: 0, y: 0 }, v).getBounds();
    expect([l.bx, l.by]).toEqual([expect.closeTo(27, 9), expect.closeTo(-36, 9)]);
    const w = new Wave({ x: 0, y: 0 }, v).getBounds();
    expect((w.bx - w.ax) * v.x + (w.by - w.ay) * v.y).toBeCloseTo(0, 9);
    expect(Math.hypot(w.bx - w.ax, w.by - w.ay)).toBeCloseTo(144, 9);
  });

  it('are lethal Hazards that move like the Bolt; the shape moves along without turning', () => {
    for (const p of [new Lance({ x: 0, y: 0 }, { x: 60, y: 80 }), new Wave({ x: 0, y: 0 }, { x: 60, y: 80 })]) {
      expect(p).toBeInstanceOf(Hazard);
      expect(p).toBeInstanceOf(Projectile);
      expect(p.lethal).toBe(true);
      const before = p.getBounds();
      p.update(0.5);
      expect(p.position).toEqual({ x: 30, y: 40 });
      const after = p.getBounds();
      expect(after.ax - before.ax).toBeCloseTo(30, 9);
      expect(after.by - before.by).toBeCloseTo(40, 9);
      p.update(0);
      expect(p.position).toEqual({ x: 30, y: 40 });
    }
  });

  it('Bolt is unchanged: circle radius 6, reach 6', () => {
    const p = new Projectile({ x: 1, y: 2 }, { x: 180, y: 0 });
    expect(p.getBounds()).toEqual({ kind: 'circle', x: 1, y: 2, r: 6 });
    expect(p.reach).toBe(6);
  });
});

describe('removal (doc 2.8, V16)', () => {
  it.each([
    ['Lance', 50, (x: number, y: number) => new Lance({ x, y }, { x: 270, y: 0 })],
    ['Wave', 80, (x: number, y: number) => new Wave({ x, y }, { x: 216, y: 0 })],
  ])('%s: kept until its farthest point (%d px) is past arena + 20 px, on every side', (_n, reach, make) => {
    const lim = 20 + reach;
    for (const [x, y, sx, sy] of [[-lim, 400, -1, 0], [W + lim, 400, 1, 0], [640, -lim, 0, -1], [640, H + lim, 0, 1]]) {
      expect(make(x, y).isOutside(ARENA)).toBe(false);
      expect(make(x + sx * 0.01, y + sy * 0.01).isOutside(ARENA)).toBe(true);
    }
  });
});

/** Runs one frame of steps 5 and 6. */
function frame(player: Player, playerStart: Vec2, projectiles: Projectile[], dt = DT) {
  moveProjectiles(projectiles, dt);
  const hit = resolveProjectileHit(player, playerStart, projectiles, dt, cs);
  return { hit, kept: removeOutsideProjectiles(projectiles, ARENA) };
}

describe('hits (V17): touching any type ends the run', () => {
  const makeLance = (x: number, y: number, speed = 270) => new Lance({ x, y }, { x: speed, y: 0 });
  const makeWave = (x: number, y: number, speed = 216) => new Wave({ x, y }, { x: speed, y: 0 });

  it.each([
    ['Lance from the side', () => makeLance(640, 419), () => makeLance(640, 419.01)],
    ['Wave end', () => makeWave(640, 400 + 80 + 14), () => makeWave(640, 400 + 80 + 14.01)],
    ['Wave front', () => makeWave(640 - 22 - 10.8, 400), () => makeWave(640 - 22.01 - 10.8, 400)],
    ['Lance tip', () => makeLance(640 - 64 - 13.5, 400), () => makeLance(640 - 64.01 - 13.5, 400)],
  ])('%s: exact touch hits, 0.01 px more misses', (_n, touch, miss) => {
    const a = new Player({ x: 640, y: 400 });
    const p = touch();
    expect(frame(a, a.position, [p]).hit).toBe(p);
    expect(a.alive).toBe(false);
    const b = new Player({ x: 640, y: 400 });
    expect(frame(b, b.position, [miss()]).hit).toBeNull();
    expect(b.alive).toBe(true);
  });

  it.each([['Lance', makeLance], ['Wave', makeWave]])('%s kills a stunned and an immune player', (_n, make) => {
    for (const wait of [0, 1.0]) {
      const player = new Player({ x: 640, y: 400 });
      player.applyStun(new StunWall({ x: 640, y: 400 }));
      player.update(wait);
      expect(wait === 0 ? player.isStunned() : player.isImmune()).toBe(true);
      expect(frame(player, player.position, [make(630, 400)]).hit).not.toBeNull();
      expect(player.alive).toBe(false);
    }
  });

  it.each([['Lance', makeLance], ['Wave', makeWave]])('%s at 20000 px/s cannot tunnel', (_n, make) => {
    const player = new Player({ x: 640, y: 400 });
    expect(frame(player, player.position, [make(140, 400, 20000)]).hit).not.toBeNull();
  });

  it('a hit in the frame in which the projectile leaves still counts', () => {
    const player = new Player({ x: W, y: 400 });
    const p = makeWave(W - 50, 400, 10000);
    const r = frame(player, player.position, [p]);
    expect(r.hit).toBe(p);
    expect(r.kept).toEqual([]);
  });

  it('the first hit in a mixed list is returned; a far-away mix does nothing', () => {
    const player = new Player({ x: 640, y: 400 });
    const far = [new Projectile({ x: 100, y: 100 }, { x: 180, y: 0 }), makeLance(100, 200), makeWave(100, 600)];
    expect(frame(player, player.position, far).hit).toBeNull();
    const wave = makeWave(630, 400);
    expect(frame(player, player.position, [...far, wave]).hit).toBe(wave);
  });

  it('every type aimed at a still player always hits it, from any border point', () => {
    const rng = seededRng(12);
    for (const type of LAUNCHABLE_TYPES) {
      const spawner = new Spawner(ARENA, new ProjectileFactory([type]));
      for (let i = 0; i < 200; i++) {
        const player = new Player({ x: rng() * W, y: rng() * H });
        let list = [spawner.spawn(player.position, 450, rng)];
        let hit: Projectile | null = null;
        for (let f = 0; f < 300 && !hit && list.length; f++) {
          const r = frame(player, player.position, list);
          hit = r.hit;
          list = r.kept;
        }
        expect(hit).not.toBeNull();
      }
    }
  });
});

describe('paths (V16, F5, F8)', () => {
  // The straight types; the Crescent and the Seeker star turn (tests/TurningProjectiles.test.ts), the Splitter splits (tests/Splitter.test.ts).
  it.each(LAUNCHABLE_TYPES.slice(0, 3).map((t, i) => [['Bolt', 'Lance', 'Wave'][i], t] as const))(
    '%s: from every part of the border it enters, crosses and leaves; never removed early',
    (_name, type) => {
      const factory = new ProjectileFactory([type]);
      const spawner = new Spawner(ARENA, factory);
      const rng = seededRng(21);
      const targets = [{ x: 640, y: 400 }, { x: 0, y: 0 }, { x: W, y: 0 }, { x: 0, y: H }, { x: W, y: H }, { x: 640, y: 0 }];
      // Border rolls: all four corners, then 100 points along the border.
      const rolls = [0, W / 4160, 0.5, (2 * W + H) / 4160, ...Array.from({ length: 100 }, (_, i) => i / 100)];
      for (const roll of rolls) {
        for (const target of [...targets, { x: rng() * W, y: rng() * H }]) {
          let first = true;
          const p = spawner.spawn(target, 180, () => { const r = first ? 0 : roll; first = false; return r; });
          const start = { ...p.position };
          const v = { ...p.velocity };
          let t = 0;
          while (!p.isOutside(ARENA)) {
            const before = p.position;
            p.update(DT);
            t += DT;
            expect(Math.hypot(p.position.x - before.x, p.position.y - before.y)).toBeCloseTo(180 * type.speed * DT, 6);
            expect(t).toBeLessThan(20); // always leaves
          }
          expect(fullyOut(p)).toBe(true);
          expect(p.velocity).toEqual(v);
          expect(p.position.x).toBeCloseTo(start.x + v.x * t, 6);
          expect(p.position.y).toBeCloseTo(start.y + v.y * t, 6);
        }
      }
    },
  );

  it('10 minutes of mixed projectiles on the full difficulty ramp: all move, all leave, none vanishes inside', () => {
    const rng = seededRng(77);
    const jitter = seededRng(78);
    const spawner = new Spawner(ARENA);
    const difficulty = new DifficultyManager();
    const player = new Player();
    let list: Projectile[] = [];
    let spawned = 0;
    let removed = 0;
    let maxAlive = 0;
    let splits = 0;
    let shards = 0;
    let t = 0;
    const perType = new Map<unknown, number>();
    const step = (dt: number, launch: boolean, frameIndex: number) => {
      if (frameIndex % 40 === 0) player.setTarget({ x: rng() * W, y: rng() * H });
      player.update(dt);
      let due = launch && spawner.update(dt, difficulty.spawnInterval(t));
      while (due) {
        const p = spawner.spawn(player.position, PROJECTILE.baseSpeed * difficulty.speedMultiplier(t), rng);
        list.push(p);
        spawned++;
        perType.set(p.constructor, (perType.get(p.constructor) ?? 0) + 1);
        due = spawner.update(0, difficulty.spawnInterval(t));
      }
      const before = list.map((p) => p.position);
      moveProjectiles(list, dt);
      retargetProjectiles(list, player.position);
      list.forEach((p, i) => { if (p.position.x === before[i].x && p.position.y === before[i].y) throw new Error('not moving'); });
      // Step 6b: the only change inside the arena is a Splitter replaced by its two Shards (doc 2.8, F8).
      const split = splitProjectiles(list, ARENA, player.position);
      const was = new Set(list);
      const now = new Set(split);
      for (const p of list) if (!now.has(p)) { splits++; if (p.kind !== 'splitter') throw new Error('vanished'); }
      for (const p of split) if (!was.has(p)) { shards++; if (p.kind !== 'shard') throw new Error('unexpected child'); }
      list = split;
      const kept = removeOutsideProjectiles(list, ARENA);
      for (const p of list) {
        if (kept.includes(p)) continue;
        removed++;
        if (!fullyOut(p)) throw new Error('removed too early');
      }
      list = kept;
      maxAlive = Math.max(maxAlive, list.length);
    };
    for (let i = 0; t < 600; i++) {
      const dt = jitter() < 0.01 ? DT : 0.008 + jitter() * 0.03;
      t += dt;
      step(dt, true, i);
    }
    expect(spawned).toBeGreaterThan(1500);
    expect(perType.size).toBe(6);
    for (const n of perType.values()) expect(Math.abs(n / spawned - 1 / 6)).toBeLessThan(0.05);
    expect(splits).toBeGreaterThan(100);
    expect(maxAlive).toBeLessThan(70);
    for (let i = 0; i < 400; i++) step(DT, false, i); // 20 s without spawns: everything is gone
    expect(list).toEqual([]);
    expect(shards).toBe(2 * splits);
    expect(removed).toBe(spawned - splits + shards);
  });

  it('a burst of 100 mixed projectiles all leave', () => {
    const rng = seededRng(5);
    const spawner = new Spawner(ARENA);
    let list = Array.from({ length: 100 }, () => spawner.spawn({ x: 640, y: 400 }, 180, rng));
    for (let i = 0; i < 400; i++) {
      moveProjectiles(list, DT);
      retargetProjectiles(list, { x: 640, y: 400 });
      list = removeOutsideProjectiles(splitProjectiles(list, ARENA, { x: 640, y: 400 }), ARENA);
    }
    expect(list).toEqual([]);
  });
});

describe('start position (doc 2.8 v13)', () => {
  // [border roll, border point, outward direction]; a corner belongs to the side it is picked on.
  const STARTS: [string, number, Vec2, Vec2][] = [
    ['top', 0.25, { x: 1040, y: 0 }, { x: 0, y: -1 }],
    ['right', 0.375, { x: W, y: 280 }, { x: 1, y: 0 }],
    ['bottom', 0.625, { x: 760, y: H }, { x: 0, y: 1 }],
    ['left', 0.875, { x: 0, y: 520 }, { x: -1, y: 0 }],
    ['top-left corner (top side)', 0, { x: 0, y: 0 }, { x: 0, y: -1 }],
    ['top-right corner (right side)', W / 4160, { x: W, y: 0 }, { x: 1, y: 0 }],
    ['bottom-right corner (bottom side)', 0.5, { x: W, y: H }, { x: 0, y: 1 }],
    ['bottom-left corner (left side)', (2 * W + H) / 4160, { x: 0, y: H }, { x: -1, y: 0 }],
    ['end of the border walk (left side)', 1, { x: 0, y: 0 }, { x: -1, y: 0 }],
  ];
  const TYPES = LAUNCHABLE_TYPES.map((type, i) => ({ name: ['Bolt', 'Lance', 'Wave', 'Crescent', 'Seeker star', 'Splitter'][i], type }));
  const PLAYERS = [
    { x: 640, y: 400 }, { x: 37, y: 711 },
    { x: 640, y: 14 }, { x: 640, y: H - 14 }, { x: 14, y: 400 }, { x: W - 14, y: 400 },
    { x: 14, y: 14 }, { x: W - 14, y: 14 }, { x: 14, y: H - 14 }, { x: W - 14, y: H - 14 },
    { x: 1040, y: 14 }, // straight below the 'top' border point
  ];

  for (const { name, type } of TYPES) {
    const spawner = new Spawner(ARENA, new ProjectileFactory([type]));
    const launch = (target: Vec2, roll: number) => {
      let first = true;
      return spawner.spawn(target, 180, () => { const r = first ? 0 : roll; first = false; return r; });
    };

    it.each(STARTS)(`${name}, %s: moved straight outward until it just touches, aimed at the player from there`, (_s, roll, point, out) => {
      for (const player of PLAYERS) {
        const p = launch(player, roll);
        const moved = (p.position.x - point.x) * out.x + (p.position.y - point.y) * out.y;
        expect(p.position.x).toBeCloseTo(point.x + out.x * moved, 9); // straight outward
        expect(p.position.y).toBeCloseTo(point.y + out.y * moved, 9);
        const { x0, y0, x1, y1 } = box(p);
        const gap = out.y < 0 ? -y1 : out.y > 0 ? y0 - H : out.x < 0 ? -x1 : x0 - W;
        expect(gap).toBeGreaterThanOrEqual(-1e-9);
        expect(gap).toBeLessThanOrEqual(0.01);
        const toPlayer = { x: player.x - p.position.x, y: player.y - p.position.y };
        const speed = 180 * type.speed;
        expect(p.velocity.x).toBeCloseTo((toPlayer.x / Math.hypot(toPlayer.x, toPlayer.y)) * speed, 6);
        expect(p.velocity.y).toBeCloseTo((toPlayer.y / Math.hypot(toPlayer.x, toPlayer.y)) * speed, 6);
      }
    });

    it(`${name}: 5000 random player places, some very near the border point: touches its side, outside, aimed right`, () => {
      const rng = seededRng(31);
      for (let i = 0; i < 5000; i++) {
        const border = rng();
        let player = { x: 14 + rng() * (W - 28), y: 14 + rng() * (H - 28) };
        if (i % 2 === 0) { // push the player as close to the border point as it can get, +- 30 px
          const at = launch(player, border).position;
          player = {
            x: Math.min(W - 14, Math.max(14, at.x + rng() * 60 - 30)),
            y: Math.min(H - 14, Math.max(14, at.y + rng() * 60 - 30)),
          };
        }
        const p = launch(player, border);
        const { x0, y0, x1, y1 } = box(p);
        const gap = Math.max(-x1, -y1, x0 - W, y0 - H);
        expect(gap).toBeGreaterThanOrEqual(-1e-9);
        expect(gap).toBeLessThanOrEqual(0.01);
        const cross = p.velocity.x * (player.y - p.position.y) - p.velocity.y * (player.x - p.position.x);
        expect(Math.abs(cross) / Math.hypot(p.velocity.x, p.velocity.y)).toBeLessThan(1e-6); // path goes through the player
      }
    });

    it(`${name}: targets outside the arena or not finite do not crash, freeze or start inside`, () => {
      for (const t of [{ x: 1040, y: -20 }, { x: 1040, y: 0 }, { x: -300, y: 900 }, { x: NaN, y: 0 }, { x: Infinity, y: 0 }]) {
        const p = launch(t, 0.25);
        expect(p.position.y).toBeLessThan(0);
        expect(p.position.y).toBeGreaterThanOrEqual(-type.reach);
      }
    });

    it(`${name}: never overlaps the arena at spawn, and is never removed before it has entered`, () => {
      for (const player of PLAYERS) {
        for (let i = 0; i <= 200; i++) {
          const p = launch(player, i / 200);
          expect(arenaOverlap(p)).toBeLessThanOrEqual(1e-9);
          expect(p.isOutside(ARENA)).toBe(false);
          let t = 0;
          while (arenaOverlap(p) <= 1e-9) {
            p.update(1 / 60);
            t += 1 / 60;
            if (p.isOutside(ARENA) || t > 20) throw new Error(`never entered: player ${player.x},${player.y} roll ${i / 200}`);
          }
        }
      }
    });
  }
});

// Longer versions of these runs are measured in logs/08-projectile-types-developer.md.
describe('pace (doc 2.8 v13, F9, V19): both limits hold at every kind of reachable place', () => {
  const PLACES: [string, () => Vec2][] = [
    ['center', () => ({ x: 640, y: 400 })],
    ['top edge', () => ({ x: 640, y: 14 })],
    ['right edge', () => ({ x: W - 14, y: 400 })],
    ['bottom edge', () => ({ x: 640, y: H - 14 })],
    ['left edge', () => ({ x: 14, y: 400 })],
    ['top-left corner', () => ({ x: 14, y: 14 })],
    ['top-right corner', () => ({ x: W - 14, y: 14 })],
    ['bottom-left corner', () => ({ x: 14, y: H - 14 })],
    ['bottom-right corner', () => ({ x: W - 14, y: H - 14 })],
    ['(50, 50)', () => ({ x: 50, y: 50 })],
  ];
  const check = (from: number, playerAt: (t: number, rng: () => number) => Vec2) => {
    for (let seed = 1; seed <= 10; seed++) {
      const r = simulatePace(seed, from, 60, playerAt);
      expect(r.maxEmpty).toBeLessThanOrEqual(2.0 + 1e-9);
      expect(r.maxEntry).toBeLessThanOrEqual(1.0 + 1e-9);
      expect(r.gone).toBe(0);
    }
  };

  it.each(PLACES)('still player at %s: 0-60 s and at the cap', (_n, playerAt) => {
    check(0, playerAt);
    check(140, playerAt);
  }, 30000);

  it('player at a random place for every spawn: 0-60 s and at the cap', () => {
    const anywhere = (_t: number, rng: () => number) => ({ x: 14 + rng() * (W - 28), y: 14 + rng() * (H - 28) });
    check(0, anywhere);
    check(140, anywhere);
  }, 30000);
});
