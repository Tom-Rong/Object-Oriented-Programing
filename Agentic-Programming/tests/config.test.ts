import { ARENA, FRAME, PLAYER, PROJECTILE, STUN, WALL } from '../src/core/config';

// The doc's literal numbers are asserted here once; other tests derive from the config.
describe('config (doc v6)', () => {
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

  it('stun 1.0 s, immunity 1.5 s, no pushback value (doc 2.3 v4)', () => {
    expect(STUN).toEqual({ duration: 1.0, immunity: 1.5 });
    expect('pushback' in STUN).toBe(false);
  });

  it('walls 32 px, check every 10.0 s, 120 px away, 8 retries, 4.0 s lifetime, max 1 (doc 2.4 v5)', () => {
    expect(WALL).toEqual({ size: 32, spawnInterval: 10.0, spawnDistance: 120, maxRetries: 8, lifetime: 4.0, max: 1 });
  });

  it('projectile radius 6, base speed 180 px/s, 20 px cleanup margin, base interval 1000 ms (doc 2.3 v6)', () => {
    expect(PROJECTILE).toEqual({ radius: 6, baseSpeed: 180, outsideMargin: 20, baseInterval: 1000 });
  });

  it('frame time cap 0.05 s (doc 2.3 v6)', () => {
    expect(FRAME.maxDt).toBe(0.05);
  });
});
