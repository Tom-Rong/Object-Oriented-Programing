import { DifficultyManager } from '../src/core/DifficultyManager';
import { Spawner } from '../src/core/Spawner';
import { updateProjectiles } from '../src/core/projectileSteps';
import { ARENA, PROJECTILE } from '../src/core/config';
import { scriptedRng } from './helpers';

const dm = new DifficultyManager();

/** Expected values straight from doc 2.3 "Difficulty details (v8)". */
const expectedInterval = (level: number) => Math.max(250, 1000 * 0.9 ** level);
const expectedMultiplier = (level: number) => Math.min(2.5, 1.1 ** level);

/** Sums `n` frames of `dt` the way GameScene accumulates `elapsed`. */
function accumulate(n: number, dt: number): number {
  let t = 0;
  for (let i = 0; i < n; i++) t += dt;
  return t;
}

describe('DifficultyManager base values (doc 2.3 v8, V9)', () => {
  it.each([0, 0.05, 1, 5, 9.9, 9.999, 10 - 1e-6])('level 0 at %s s: 1000 ms, x1.0', (t) => {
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
  it('10.0 s is level 1: 900 ms, x1.1', () => {
    expect(dm.spawnInterval(10)).toBeCloseTo(900, 9);
    expect(dm.speedMultiplier(10)).toBeCloseTo(1.1, 12);
  });

  it('20.0 s is level 2: 810 ms, x1.21; 19.99 s is still level 1', () => {
    expect(dm.spawnInterval(20)).toBeCloseTo(810, 9);
    expect(dm.speedMultiplier(20)).toBeCloseTo(1.21, 12);
    expect(dm.spawnInterval(19.99)).toBeCloseTo(900, 9);
    expect(dm.speedMultiplier(19.99)).toBeCloseTo(1.1, 12);
  });

  it('accumulated 0.05 s frames: level 1 exactly at frame 200 (10 s), level 2 at frame 400 (20 s)', () => {
    expect(dm.spawnInterval(accumulate(199, 0.05))).toBe(1000);
    expect(dm.spawnInterval(accumulate(200, 0.05))).toBeCloseTo(900, 9);
    expect(dm.speedMultiplier(accumulate(200, 0.05))).toBeCloseTo(1.1, 12);
    expect(dm.spawnInterval(accumulate(399, 0.05))).toBeCloseTo(900, 9);
    expect(dm.spawnInterval(accumulate(400, 0.05))).toBeCloseTo(810, 9);
    expect(dm.speedMultiplier(accumulate(400, 0.05))).toBeCloseTo(1.21, 12);
  });

  it('accumulated 60 fps frames: level 1 at frame 600 at the latest (10 s)', () => {
    expect(dm.spawnInterval(accumulate(599, 1 / 60))).toBe(1000);
    expect(dm.spawnInterval(accumulate(600, 1 / 60))).toBeCloseTo(900, 9);
  });

  it.each(Array.from({ length: 20 }, (_, i) => i))('level %i matches the doc formulas', (level) => {
    expect(dm.spawnInterval(level * 10)).toBeCloseTo(expectedInterval(level), 9);
    expect(dm.speedMultiplier(level * 10)).toBeCloseTo(expectedMultiplier(level), 12);
    expect(dm.spawnInterval(level * 10 + 9.5)).toBeCloseTo(expectedInterval(level), 9);
  });
});

describe('DifficultyManager floor and cap', () => {
  it('interval floor: level 13 (130 s) is ~254.2 ms, level 14 (140 s) is 250 ms', () => {
    expect(dm.spawnInterval(130)).toBeCloseTo(254.186582833, 6);
    expect(dm.spawnInterval(139.99)).toBeGreaterThan(250);
    expect(dm.spawnInterval(140)).toBe(250);
  });

  it('speed cap: level 9 (90 s) is ~x2.358, level 10 (100 s) is x2.5 = 450 px/s', () => {
    expect(dm.speedMultiplier(90)).toBeCloseTo(2.357947691, 8);
    expect(dm.speedMultiplier(99.99)).toBeLessThan(2.5);
    expect(dm.speedMultiplier(100)).toBe(2.5);
    expect(PROJECTILE.baseSpeed * dm.speedMultiplier(100)).toBe(450);
  });

  it.each([150, 1000, 1e6, 1e12, Number.MAX_VALUE, Infinity])('far beyond (%s s): 250 ms and x2.5', (t) => {
    expect(dm.spawnInterval(t)).toBe(250);
    expect(dm.speedMultiplier(t)).toBe(2.5);
  });

  it('values are monotonic: interval never rises, multiplier never falls', () => {
    let prevI = Infinity;
    let prevM = 0;
    for (let t = 0; t <= 300; t += 0.5) {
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
    const old = spawner.spawn(target, speedAt(9.95), scriptedRng([0.1]));
    const before = { ...old.velocity };

    let projectiles = [old];
    projectiles = updateProjectiles(projectiles, 0.05, ARENA); // time passes into level 1
    const fresh = spawner.spawn(target, speedAt(10), scriptedRng([0.1]));
    projectiles.push(fresh);
    projectiles = updateProjectiles(projectiles, 0.05, ARENA);

    expect(old.velocity).toEqual(before);
    expect(Math.hypot(old.velocity.x, old.velocity.y)).toBeCloseTo(180, 9);
    expect(Math.hypot(fresh.velocity.x, fresh.velocity.y)).toBeCloseTo(198, 9);
  });
});
