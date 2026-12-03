import { Spawner } from '../src/core/Spawner';
import { ProjectileFactory } from '../src/core/ProjectileFactory';
import { Lance } from '../src/core/projectiles/Lance';
import { Wave } from '../src/core/projectiles/Wave';
import { Projectile } from '../src/core/Projectile';
import { ARENA, PROJECTILE } from '../src/core/config';
import { scriptedRng, seededRng } from './helpers';

const W = ARENA.width;
const H = ARENA.height;
const PERIMETER = 2 * (W + H); // 4160
const BASE = PROJECTILE.baseInterval; // 1000 ms
const SPEED = PROJECTILE.baseSpeed; // 180 px/s
/** The first rng value of a spawn picks the type; 0 is the Bolt. */
const BOLT_ROLL = 0;
const speedOf = (p: Projectile) => Math.hypot(p.velocity.x, p.velocity.y);

describe('Spawner timing (interval in ms, doc 2.3 v6)', () => {
  it('first spawn is at 1.0 s with 50 ms frames (frame 20), not before', () => {
    const s = new Spawner();
    for (let i = 1; i <= 19; i++) expect(s.update(0.05, BASE)).toBe(false);
    expect(s.update(0.05, BASE)).toBe(true);
  });

  it('first spawn is at 1.0 s with 60 fps frames (frame 60)', () => {
    const s = new Spawner();
    let frame = 1;
    while (!s.update(1 / 60, BASE)) frame++;
    expect(frame).toBe(60);
  });

  it('spawns every 1000 ms: exactly at 1, 2, ..., 10 s over 10 s', () => {
    const s = new Spawner();
    const times: number[] = [];
    for (let i = 1; i <= 200; i++) if (s.update(0.05, BASE)) times.push(Math.round(i * 50) / 1000);
    expect(times).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('does not drift over a long run at 60 fps (100 spawns in 100 s)', () => {
    const s = new Spawner();
    let count = 0;
    for (let i = 0; i < 6000; i++) if (s.update(1 / 60, BASE)) count++;
    expect(count).toBe(100);
  });

  it('keeps leftover time: a long frame owes spawns that update(0) catches up', () => {
    const s = new Spawner();
    expect(s.update(3.5, BASE)).toBe(true);
    expect(s.update(0, BASE)).toBe(true);
    expect(s.update(0, BASE)).toBe(true);
    expect(s.update(0, BASE)).toBe(false); // 0.5 s left over
    expect(s.update(0.49, BASE)).toBe(false);
    expect(s.update(0.01, BASE)).toBe(true); // 4.0 s
  });

  it('keeps leftover across uneven frames (0.7 + 0.7 + 0.6 s = 2 spawns)', () => {
    const s = new Spawner();
    expect(s.update(0.7, BASE)).toBe(false);
    expect(s.update(0.7, BASE)).toBe(true);
    expect(s.update(0.6, BASE)).toBe(true);
  });

  it('uses the interval passed in (e.g. 250 ms) and ignores dt <= 0', () => {
    const s = new Spawner();
    expect(s.update(0.25, 250)).toBe(true);
    expect(s.update(-5, 250)).toBe(false);
    expect(s.update(0, 250)).toBe(false);
  });
});

/** Runs one frame plus the dt = 0 catch-up loop (as GameScene does) and counts the spawns. */
function spawnsInFrame(s: Spawner, dt: number, interval: number, limit = 10000): number {
  let n = 0;
  let due = s.update(dt, interval);
  while (due) {
    n++;
    if (n > limit) throw new Error('catch-up loop did not terminate');
    due = s.update(0, interval);
  }
  return n;
}

describe('Spawner guard: intervals below 1 ms count as 1 ms (doc 2.3 v8, V9)', () => {
  it('a 0.05 s frame at exactly 1 ms owes 50 spawns, and the loop ends', () => {
    expect(spawnsInFrame(new Spawner(), 0.05, 1)).toBe(50);
  });

  it.each([0.5, 0.001, 1e-12, 0, -100, Number.NaN, -Infinity])(
    'interval %s ms behaves like 1 ms: 50 spawns in a 0.05 s frame, loop terminates',
    (interval) => {
      expect(spawnsInFrame(new Spawner(), 0.05, interval)).toBe(50);
    },
  );

  it('never more than 50 spawns per 0.05 s frame over many frames with a tiny interval', () => {
    const s = new Spawner();
    let total = 0;
    for (let i = 0; i < 200; i++) {
      const n = spawnsInFrame(s, 0.05, 0);
      expect(n).toBeLessThanOrEqual(50);
      total += n;
    }
    expect(total).toBe(10000); // 200 frames x 50, no lost or extra spawns
  });

  it('leftover time from a normal interval does not push a tiny-interval frame above 50', () => {
    const s = new Spawner();
    expect(s.update(0.999, 1000)).toBe(false); // 0.999 s leftover
    // Switching to the guard: 0.999 s owed + 0.05 s; one frame of the catch-up loop still ends.
    const n = spawnsInFrame(s, 0.05, 0);
    expect(n).toBe(1049);
    expect(spawnsInFrame(s, 0.05, 0)).toBeLessThanOrEqual(50);
  });

  it('intervals at or above 1 ms are used as given (250 ms floor -> 4 per second)', () => {
    const s = new Spawner();
    let count = 0;
    for (let i = 0; i < 20; i++) count += spawnsInFrame(s, 0.05, 250);
    expect(count).toBe(4);
  });
});

describe('Spawner.spawn: uniform border point, start outside (doc 2.3 spawn details, 2.8 Start position)', () => {
  const center = { x: W / 2, y: H / 2 };
  const s = new Spawner(ARENA);

  it('uses exactly two rng calls per spawn: the type first, then the border point (doc 2.8)', () => {
    const rng = scriptedRng([BOLT_ROLL, 0.3]);
    s.spawn(center, SPEED, rng);
    expect(rng.calls).toBe(2);
    const order = s.spawn(center, SPEED, scriptedRng([0.5, 0.25])); // 0.5 = Lance, 0.25 = (1040, 0)
    expect(order).toBeInstanceOf(Lance);
    expect(order.position.x).toBe(1040); // y: see ProjectileTypes.test.ts "start position"
  });

  it.each([
    ['top', 0.25, { x: 1040, y: -6 }],       // 1040 px along
    ['right', 0.375, { x: W + 6, y: 280 }],     // 1560 = 1280 + 280
    ['bottom', 0.625, { x: 760, y: H + 6 }],    // 2600 = 2080 + 520 (right to left)
    ['left', 0.875, { x: -6, y: 520 }],      // 3640 = 3360 + 280 (bottom to top)
  ])('each side is reachable: %s, starting 6 px (its reach) outside', (_side, roll, expected) => {
    expect(s.spawn(center, SPEED, scriptedRng([BOLT_ROLL, roll as number])).position).toEqual(expected);
  });

  it('corners map correctly (clockwise from the top-left corner)', () => {
    expect(s.spawn(center, SPEED, scriptedRng([BOLT_ROLL, 0])).position).toEqual({ x: 0, y: -6 });
    const tr = s.spawn(center, SPEED, scriptedRng([BOLT_ROLL, W / PERIMETER])).position;
    expect(tr.x).toBeCloseTo(W + 6, 9);
    expect(tr.y).toBeCloseTo(0, 9);
    expect(s.spawn(center, SPEED, scriptedRng([BOLT_ROLL, 0.5])).position).toEqual({ x: W, y: H + 6 }); // 2080 = W + H
    const bl = s.spawn(center, SPEED, scriptedRng([BOLT_ROLL, (2 * W + H) / PERIMETER])).position;
    expect(bl.x).toBeCloseTo(-6, 9);
    expect(bl.y).toBeCloseTo(H, 9);
    // rng -> 1 wraps back toward the top-left corner along the left side.
    const end = s.spawn(center, SPEED, scriptedRng([BOLT_ROLL, 0.9999999])).position;
    expect(end.x).toBe(-6);
    expect(end.y).toBeCloseTo(0, 2);
    // Defensive: rng() === 1 still works: the end of the left side.
    expect(s.spawn(center, SPEED, scriptedRng([BOLT_ROLL, 1])).position).toEqual({ x: -6, y: 0 });
  });

  it('every spawn starts outside its side by at most its reach; distribution is proportional to side length (seeded)', () => {
    const rng = seededRng(42);
    const N = 40000;
    const counts = { top: 0, right: 0, bottom: 0, left: 0 };
    for (let i = 0; i < N; i++) {
      const p = s.spawn(center, SPEED, rng);
      const { x, y } = p.position;
      if (y < 0 && y >= -p.reach) counts.top++;
      else if (x > W && x <= W + p.reach) counts.right++;
      else if (y > H && y <= H + p.reach) counts.bottom++;
      else if (x < 0 && x >= -p.reach) counts.left++;
      else throw new Error(`wrong start: ${x}, ${y}`);
    }
    // Expected: top/bottom 1280 / 4160 = 30.77% each, left/right 800 / 4160 = 19.23% each.
    expect((counts.top + counts.bottom) / N).toBeCloseTo(2560 / 4160, 1); // ~61.5%
    expect(Math.abs((counts.top + counts.bottom) / N - 0.615)).toBeLessThan(0.01);
    for (const side of [counts.top, counts.bottom]) expect(Math.abs(side / N - 1280 / 4160)).toBeLessThan(0.01);
    for (const side of [counts.left, counts.right]) expect(Math.abs(side / N - 800 / 4160)).toBeLessThan(0.01);
  });

  it('points along a side are uniform (top side split into 4 bins, each ~25%)', () => {
    const rng = seededRng(7);
    const bins = [0, 0, 0, 0];
    let total = 0;
    for (let i = 0; i < 40000; i++) {
      const { x, y } = s.spawn(center, SPEED, rng).position;
      if (y >= 0) continue;
      bins[Math.min(3, Math.floor((x / W) * 4))]++;
      total++;
    }
    for (const b of bins) expect(Math.abs(b / total - 0.25)).toBeLessThan(0.02);
  });

  it('aims at the target with speed 180 px/s', () => {
    const p = s.spawn({ x: 640, y: 400 }, SPEED, scriptedRng([BOLT_ROLL, 0])); // from (0, -6)
    expect(speedOf(p)).toBeCloseTo(180, 9);
    const len = Math.hypot(640, 406);
    expect(p.velocity.x).toBeCloseTo((640 / len) * 180, 9);
    expect(p.velocity.y).toBeCloseTo((406 / len) * 180, 9);
  });

  it('aims at the target position at spawn time (later target moves do not steer it)', () => {
    const target = { x: 100, y: 280 };
    const p = s.spawn(target, SPEED, scriptedRng([BOLT_ROLL, 0.375])); // from (1286, 280)
    target.x = 1000;
    target.y = 50;
    expect(p.velocity).toEqual({ x: -180, y: 0 });
    p.update(1);
    expect(p.velocity).toEqual({ x: -180, y: 0 });
    expect(p.position).toEqual({ x: 1106, y: 280 });
  });

  it('flies straight through the target point', () => {
    const target = { x: 300, y: 650 };
    const p = s.spawn(target, SPEED, scriptedRng([BOLT_ROLL, 0.1]));
    const t = Math.hypot(target.x - p.position.x, target.y - p.position.y) / SPEED;
    p.update(t);
    expect(p.position.x).toBeCloseTo(target.x, 6);
    expect(p.position.y).toBeCloseTo(target.y, 6);
  });

  it('uses the given speed (e.g. 450 px/s)', () => {
    expect(speedOf(s.spawn(center, 450, scriptedRng([BOLT_ROLL, 0.6])))).toBeCloseTo(450, 9);
  });

  it('zero-length aim (target on the start point) falls back to the arena center', () => {
    const p = s.spawn({ x: 1040, y: -6 }, SPEED, scriptedRng([BOLT_ROLL, 0.25])); // starts at (1040, -6)
    const d = Math.hypot(-400, 406);
    expect(p.velocity.x).toBeCloseTo((-400 / d) * 180, 9);
    expect(p.velocity.y).toBeCloseTo((406 / d) * 180, 9);
    const corner = s.spawn({ x: 0, y: -6 }, SPEED, scriptedRng([BOLT_ROLL, 0])); // starts at (0, -6)
    const len = Math.hypot(640, 406);
    expect(corner.velocity.x).toBeCloseTo((640 / len) * 180, 9);
    expect(corner.velocity.y).toBeCloseTo((406 / len) * 180, 9);
  });

  it('returns a radius 6 projectile', () => {
    expect(s.spawn(center, SPEED, scriptedRng([BOLT_ROLL, 0])).radius).toBe(6);
  });

  it.each([1, -0.5, 2, Number.NaN, Infinity, -Infinity])('rng() === %s: no crash, starts just outside a corner', (v) => {
    const p = s.spawn(center, SPEED, () => v);
    // Both ends of the border walk are the top-left corner: 0 is on the top side, 1 on the left side.
    expect(p.position).toEqual(v >= 1 ? { x: expect.any(Number), y: 0 } : { x: 0, y: -6 });
    if (v >= 1) expect(p.position.x).toBeLessThan(0);
    expect(Math.hypot(p.velocity.x, p.velocity.y)).toBeGreaterThan(0);
  });

  it('uses the injected factory', () => {
    const waves = new Spawner(ARENA, new ProjectileFactory([{ speed: 2, reach: 80, extentAlong: Wave.extentAlong, build: (p, v) => new Wave(p, v) }]));
    const p = waves.spawn(center, 100, scriptedRng([0, 0.3]));
    expect(p).toBeInstanceOf(Wave);
    expect(speedOf(p)).toBeCloseTo(200, 9);
  });

  it('uses the arena size passed to the constructor (perimeter 300 for 100x50)', () => {
    const small = new Spawner({ width: 100, height: 50 });
    expect(small.spawn({ x: 50, y: 25 }, SPEED, scriptedRng([BOLT_ROLL, 0.5])).position).toEqual({ x: 100, y: 56 });
    expect(small.spawn({ x: 50, y: 25 }, SPEED, scriptedRng([BOLT_ROLL, 0.6])).position).toEqual({ x: 70, y: 56 });
  });
});
