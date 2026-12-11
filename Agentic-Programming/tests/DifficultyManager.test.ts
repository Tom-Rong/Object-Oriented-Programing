import { DifficultyManager } from '../src/core/DifficultyManager';
import { Spawner } from '../src/core/Spawner';
import { moveProjectiles } from '../src/core/projectileSteps';
import { ARENA, PROJECTILE } from '../src/core/config';
import { scriptedRng } from './helpers';

const dm = new DifficultyManager();

/** Expected values straight from doc 2.3 "Difficulty details (v8)"; one level per 30 s since v20. */
const expectedInterval = (level: number) => Math.max(250, 1000 * 0.9 ** level);
const expectedMultiplier = (level: number) => Math.min(2.5, 1.1 ** level);

/** Sums `n` frames of `dt` the way GameScene accumulates `elapsed`. */
function accumulate(n: number, dt: number): number {
  let t = 0;
  for (let i = 0; i < n; i++) t += dt;
  return t;
}

describe('DifficultyManager base values (doc 2.3 v8, V9)', () => {
  it.each([0, 0.05, 1, 5, 10, 20, 29.9, 29.999, 30 - 1e-6])('level 0 at %s s (v20: 0-30 s): 1000 ms, x1.0', (t) => {
    expect(dm.spawnInterval(t)).toBe(1000);
    expect(dm.speedMultiplier(t)).toBe(1);
  });

  it('is stateless: the same input gives the same output in any call order', () => {
    const a = dm.spawnInterval(55);
    dm.spawnInterval(500);
    dm.speedMultiplier(3);
    expect(dm.spawnInterval(55)).toBe(a);
    expect(new DifficultyManager().spawnInterval(55)).toBe(a);
  });
});

describe('DifficultyManager step boundaries', () => {
  it('30.0 s is level 1 (v20): 900 ms, x1.1; the old 10 s step is gone', () => {
    expect(dm.spawnInterval(30)).toBeCloseTo(900, 9);
    expect(dm.speedMultiplier(30)).toBeCloseTo(1.1, 12);
    expect(dm.spawnInterval(10)).toBe(1000);
  });

  it('60.0 s is level 2: 810 ms, x1.21; 59.99 s is still level 1', () => {
    expect(dm.spawnInterval(60)).toBeCloseTo(810, 9);
    expect(dm.speedMultiplier(60)).toBeCloseTo(1.21, 12);
    expect(dm.spawnInterval(59.99)).toBeCloseTo(900, 9);
    expect(dm.speedMultiplier(59.99)).toBeCloseTo(1.1, 12);
  });

  it('accumulated 0.05 s frames: level 1 exactly at frame 600 (30 s), level 2 at frame 1200 (60 s)', () => {
    expect(dm.spawnInterval(accumulate(599, 0.05))).toBe(1000);
    expect(dm.spawnInterval(accumulate(600, 0.05))).toBeCloseTo(900, 9);
    expect(dm.speedMultiplier(accumulate(600, 0.05))).toBeCloseTo(1.1, 12);
    expect(dm.spawnInterval(accumulate(1199, 0.05))).toBeCloseTo(900, 9);
    expect(dm.spawnInterval(accumulate(1200, 0.05))).toBeCloseTo(810, 9);
    expect(dm.speedMultiplier(accumulate(1200, 0.05))).toBeCloseTo(1.21, 12);
  });

  it('accumulated 60 fps frames: level 1 at frame 1800 at the latest (30 s)', () => {
    expect(dm.spawnInterval(accumulate(1799, 1 / 60))).toBe(1000);
    expect(dm.spawnInterval(accumulate(1800, 1 / 60))).toBeCloseTo(900, 9);
  });

  it.each(Array.from({ length: 20 }, (_, i) => i))('level %i matches the doc formulas', (level) => {
    expect(dm.spawnInterval(level * 30)).toBeCloseTo(expectedInterval(level), 9);
    expect(dm.speedMultiplier(level * 30)).toBeCloseTo(expectedMultiplier(level), 12);
    expect(dm.spawnInterval(level * 30 + 29.5)).toBeCloseTo(expectedInterval(level), 9);
  });
});

describe('DifficultyManager floor and cap', () => {
  it('interval floor: level 13 (390 s) is ~254.2 ms, level 14 (420 s) is 250 ms', () => {
    expect(dm.spawnInterval(390)).toBeCloseTo(254.186582833, 6);
    expect(dm.spawnInterval(419.99)).toBeGreaterThan(250);
    expect(dm.spawnInterval(420)).toBe(250);
  });

  it('speed cap: level 9 (270 s) is ~x2.358, level 10 (300 s) is x2.5 = 450 px/s', () => {
    expect(dm.speedMultiplier(270)).toBeCloseTo(2.357947691, 8);
    expect(dm.speedMultiplier(299.99)).toBeLessThan(2.5);
    expect(dm.speedMultiplier(300)).toBe(2.5);
    expect(PROJECTILE.baseSpeed * dm.speedMultiplier(300)).toBe(450);
  });

  it.each([450, 1000, 1e6, 1e12, Number.MAX_VALUE, Infinity])('far beyond (%s s): 250 ms and x2.5', (t) => {
    expect(dm.spawnInterval(t)).toBe(250);
    expect(dm.speedMultiplier(t)).toBe(2.5);
  });

  it('values are monotonic: interval never rises, multiplier never falls', () => {
    let prevI = Infinity;
    let prevM = 0;
    for (let t = 0; t <= 900; t += 0.5) {
      const i = dm.spawnInterval(t);
      const m = dm.speedMultiplier(t);
      expect(i).toBeLessThanOrEqual(prevI);
      expect(m).toBeGreaterThanOrEqual(prevM);
      expect(i).toBeGreaterThanOrEqual(250);
      expect(m).toBeLessThanOrEqual(2.5);
      prevI = i;
      prevM = m;
    }
  });
});

describe('DifficultyManager invalid input (documented: level 0)', () => {
  it.each([-1, -10, -1e9, -Infinity, Number.NaN])('elapsed %s gives the base values', (t) => {
    expect(dm.spawnInterval(t)).toBe(1000);
    expect(dm.speedMultiplier(t)).toBe(1);
  });
});

describe('speed is fixed at spawn: existing projectiles keep their speed (doc 2.3 v8, V9)', () => {
  it('a projectile spawned at level 0 keeps 180 px/s after the level rises; a new one gets the new speed', () => {
    const spawner = new Spawner(ARENA);
    const target = { x: 640, y: 400 };
    const speedAt = (t: number) => PROJECTILE.baseSpeed * dm.speedMultiplier(t);
    const old = spawner.spawn(target, speedAt(29.95), scriptedRng([0, 0.1]));
    const before = { ...old.velocity };

    const projectiles = [old];
    moveProjectiles(projectiles, 0.05); // time passes into level 1
    const fresh = spawner.spawn(target, speedAt(30), scriptedRng([0, 0.1]));
    projectiles.push(fresh);
    moveProjectiles(projectiles, 0.05);

    expect(old.velocity).toEqual(before);
    expect(Math.hypot(old.velocity.x, old.velocity.y)).toBeCloseTo(180, 9);
    expect(Math.hypot(fresh.velocity.x, fresh.velocity.y)).toBeCloseTo(198, 9);
  });
});
