import { ARENA, PLAYER } from '../src/core/config';

// The doc's literal numbers are asserted here once; other tests derive from the config.
describe('config (doc v3)', () => {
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
});
