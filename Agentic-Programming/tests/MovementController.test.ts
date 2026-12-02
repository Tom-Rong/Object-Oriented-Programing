import { MovementController } from '../src/core/MovementController';
import { PLAYER } from '../src/core/config';

describe('MovementController (doc 2.3, V4)', () => {
  const mc = new MovementController();
  const v = PLAYER.speed;

  it('defaults to 320 px/s and 2 px stop distance', () => {
    expect(mc.speed).toBe(320);
    expect(mc.speed).toBe(PLAYER.speed);
    expect(mc.stopDistance).toBe(2);
  });

  it('moves speed * dt in a straight line toward the target', () => {
    const dt = 0.25; // 80 px along a 3-4-5 line
    const travel = v * dt;
    const p = mc.step({ x: 0, y: 0 }, { x: 300, y: 400 }, dt);
    expect(p.x).toBeCloseTo(0.6 * travel);
    expect(p.y).toBeCloseTo(0.8 * travel);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(travel);
  });

  it('never overshoots the target', () => {
    expect(mc.step({ x: 0, y: 0 }, { x: 10, y: 0 }, 1)).toEqual({ x: 10, y: 0 });
  });

  it('does not move when within 2 px of the target', () => {
    expect(mc.step({ x: 0, y: 0 }, { x: 1.5, y: 1 }, 1)).toEqual({ x: 0, y: 0 });
    expect(mc.hasArrived({ x: 0, y: 0 }, { x: 2, y: 0 })).toBe(true);
    expect(mc.hasArrived({ x: 0, y: 0 }, { x: 2.01, y: 0 })).toBe(false);
  });

  it('does not move for dt <= 0', () => {
    expect(mc.step({ x: 5, y: 5 }, { x: 100, y: 5 }, 0)).toEqual({ x: 5, y: 5 });
  });

  it('does not mutate its inputs', () => {
    const from = { x: 0, y: 0 };
    mc.step(from, { x: 100, y: 0 }, 0.1);
    expect(from).toEqual({ x: 0, y: 0 });
  });

  it('honours a custom speed', () => {
    expect(new MovementController(50).step({ x: 0, y: 0 }, { x: 100, y: 0 }, 1).x).toBeCloseTo(50);
  });
});
