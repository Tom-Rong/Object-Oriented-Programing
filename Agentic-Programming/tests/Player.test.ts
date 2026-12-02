import { Player } from '../src/core/Player';
import { ARENA } from '../src/core/config';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

function run(p: Player, seconds: number, dt = 1 / 60): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) p.update(dt);
}

describe('Player', () => {
  it('starts at the arena center (480, 320) with radius 14, alive (doc 2.3, 2.4)', () => {
    const p = new Player();
    expect(p.position).toEqual({ x: 480, y: 320 });
    expect(p.radius).toBe(14);
    expect(p.alive).toBe(true);
    expect(p.getTarget()).toBeNull();
  });

  it('returns circle bounds at its position', () => {
    const p = new Player({ x: 100, y: 200 });
    expect(p.getBounds()).toEqual({ kind: 'circle', x: 100, y: 200, r: 14 });
  });

  it('does not move without a target', () => {
    const p = new Player();
    run(p, 1);
    expect(p.position).toEqual({ x: 480, y: 320 });
  });

  describe('V4 movement', () => {
    it('moves at 200 px/s toward the target', () => {
      const p = new Player();
      p.setTarget({ x: 880, y: 320 });
      run(p, 1);
      expect(p.position.x).toBeCloseTo(680, 5);
      expect(p.position.y).toBeCloseTo(320, 5);
    });

    it('moves in a straight line (diagonal)', () => {
      const p = new Player({ x: 100, y: 100 });
      p.setTarget({ x: 400, y: 500 }); // 500 px away, direction (0.6, 0.8)
      run(p, 1);
      expect(p.position.x).toBeCloseTo(220, 5);
      expect(p.position.y).toBeCloseTo(260, 5);
    });

    it('reaches the target in distance / 200 s, stops within 2 px, and clears the target', () => {
      const p = new Player();
      p.setTarget({ x: 680, y: 320 }); // 200 px -> 1 s
      run(p, 1.05);
      expect(dist(p.position, { x: 680, y: 320 })).toBeLessThanOrEqual(2);
      expect(p.getTarget()).toBeNull();
      const stopped = { ...p.position };
      run(p, 1);
      expect(p.position).toEqual(stopped);
    });

    it('does not reach the target early', () => {
      const p = new Player();
      p.setTarget({ x: 680, y: 320 });
      run(p, 0.9);
      expect(dist(p.position, { x: 680, y: 320 })).toBeGreaterThan(2);
    });

    it('a new target replaces the old one (held right button)', () => {
      const p = new Player();
      p.setTarget({ x: 880, y: 320 });
      run(p, 0.5);
      p.setTarget({ x: 580, y: 100 });
      run(p, 3);
      expect(dist(p.position, { x: 580, y: 100 })).toBeLessThanOrEqual(2);
    });

    it('stop() clears the target and halts movement', () => {
      const p = new Player();
      p.setTarget({ x: 880, y: 320 });
      run(p, 0.5);
      p.stop();
      const at = { ...p.position };
      run(p, 1);
      expect(p.getTarget()).toBeNull();
      expect(p.position).toEqual(at);
    });

    it('a single large dt does not overshoot', () => {
      const p = new Player();
      p.setTarget({ x: 500, y: 320 });
      p.update(5);
      expect(p.position).toEqual({ x: 500, y: 320 });
    });
  });

  describe('V11 stays in arena (F6)', () => {
    const inside = (p: Player) => {
      expect(p.position.x).toBeGreaterThanOrEqual(p.radius);
      expect(p.position.x).toBeLessThanOrEqual(ARENA.width - p.radius);
      expect(p.position.y).toBeGreaterThanOrEqual(p.radius);
      expect(p.position.y).toBeLessThanOrEqual(ARENA.height - p.radius);
    };

    it.each([
      { x: -500, y: 320 },
      { x: 5000, y: 320 },
      { x: 480, y: -500 },
      { x: 480, y: 5000 },
      { x: -100, y: -100 },
      { x: 2000, y: 2000 },
    ])('target %o outside the arena keeps the whole circle inside', (target) => {
      const p = new Player();
      p.setTarget(target);
      for (let i = 0; i < 600; i++) {
        p.update(1 / 60);
        inside(p);
      }
      expect(p.getTarget()).toBeNull(); // clamped target is reachable, so the player stops
    });

    it('a start position outside the arena is clamped', () => {
      const p = new Player({ x: -50, y: 9999 });
      expect(p.position).toEqual({ x: 14, y: ARENA.height - 14 });
    });

    it('stays inside with random targets and frame times', () => {
      let seed = 12345;
      const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
      const p = new Player();
      for (let i = 0; i < 2000; i++) {
        if (i % 20 === 0) p.setTarget({ x: rng() * 2000 - 500, y: rng() * 1600 - 500 });
        p.update(rng() * 0.1);
        inside(p);
      }
    });
  });
});
