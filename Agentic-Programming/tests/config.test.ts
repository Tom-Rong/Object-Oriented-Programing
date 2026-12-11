import { ARENA, BLINK, BOLT, DIFFICULTY, FRAME, LANCE, PLAYER, PROJECTILE, SPAWNER, STUN, WALL, WAVE } from '../src/core/config';

// The doc's literal numbers are asserted here once; other tests derive from the config.
describe('config (doc v13)', () => {
  it('arena is 1280x800 (doc 2.3)', () => {
    expect(ARENA.width).toBe(1280);
    expect(ARENA.height).toBe(800);
  });

  it('player radius 14, speed 320 px/s, stop distance 2 px (doc 2.3)', () => {
    expect(PLAYER.radius).toBe(14);
    expect(PLAYER.speed).toBe(320);
    expect(PLAYER.stopDistance).toBe(2);
  });

  it('player starts at the arena center (640, 400) (doc 2.4)', () => {
    expect(PLAYER.start).toEqual({ x: 640, y: 400 });
    expect(PLAYER.start).toEqual({ x: ARENA.width / 2, y: ARENA.height / 2 });
  });

  it('blink range 150 px, 3.0 s cooldown, 1e-9 s tolerance (doc 2.3 v9)', () => {
    expect(BLINK).toEqual({ range: 150, cooldown: 3.0, tolerance: 1e-9 });
  });

  it('stun 1.0 s, immunity 1.5 s, no pushback value (doc 2.3 v4)', () => {
    expect(STUN).toEqual({ duration: 1.0, immunity: 1.5 });
    expect('pushback' in STUN).toBe(false);
  });

  it('ring radius 150, band 8, check every 15.0 s (v19), 0.3 s arming, 4.0 s lifetime, max 1 (doc 2.4 v7)', () => {
    expect(WALL).toEqual({ ringRadius: 150, thickness: 8, spawnInterval: 15.0, armTime: 0.3, lifetime: 4.0, max: 1 });
  });

  it('removed v5 square-wall values are gone (size, spawnDistance, maxRetries)', () => {
    for (const k of ['size', 'spawnDistance', 'maxRetries']) expect(k in WALL).toBe(false);
  });

  it('clear space inside the ring is 146 - 14 = 132 px (doc 2.4 v7)', () => {
    expect(WALL.ringRadius - WALL.thickness / 2 - PLAYER.radius).toBe(132);
  });

  it('the player cannot leave the cage during the warning: 320 px/s x 0.3 s = 96 px < 132 px (doc 2.4 v7)', () => {
    expect(PLAYER.speed * WALL.armTime).toBeCloseTo(96, 9);
    expect(PLAYER.speed * WALL.armTime).toBeLessThan(WALL.ringRadius - WALL.thickness / 2 - PLAYER.radius);
  });

  it('projectile radius 6, base speed 180 px/s, 20 px cleanup margin, base interval 1000 ms (doc 2.3 v6)', () => {
    expect(PROJECTILE).toEqual({ radius: 6, baseSpeed: 180, outsideMargin: 20, baseInterval: 1000 });
  });

  it('projectile types: Bolt 1.0x, Lance 100x10 1.5x, Wave 160x16 1.2x (doc 2.8)', () => {
    expect(BOLT).toEqual({ speed: 1.0 });
    expect(LANCE).toEqual({ length: 100, thickness: 10, speed: 1.5 });
    expect(WAVE).toEqual({ length: 160, thickness: 16, speed: 1.2 });
  });

  it('frame time cap 0.05 s (doc 2.3 v6)', () => {
    expect(FRAME.maxDt).toBe(0.05);
  });

  it('difficulty: 30 s step (v20) (1e-9 s tolerance), x0.9 interval floor 250 ms, x1.1 speed cap 2.5 (doc 2.3 v8)', () => {
    expect(DIFFICULTY).toEqual({
      stepSeconds: 30, tolerance: 1e-9, intervalFactor: 0.9, minInterval: 250, speedFactor: 1.1, maxSpeedMultiplier: 2.5,
    });
  });

  it('spawner guard: intervals below 1 ms count as 1 ms (doc 2.3 v8)', () => {
    expect(SPAWNER.minInterval).toBe(1);
    expect(FRAME.maxDt / (SPAWNER.minInterval / 1000)).toBeCloseTo(50, 9); // at most 50 spawns per frame
  });
});
