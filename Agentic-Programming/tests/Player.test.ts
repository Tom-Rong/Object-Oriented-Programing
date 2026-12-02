import { Player } from '../src/core/Player';
import { ARENA, PLAYER } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

function run(p: Player, seconds: number, dt = 1 / 60): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) p.update(dt);
}

// Values derived from the config (doc v3: arena 1280x800, speed 320 px/s, start (640, 400)).
const S = PLAYER.start;
const V = PLAYER.speed;
const R = PLAYER.radius;

describe('Player', () => {
  it('starts at the arena center (640, 400) with radius 14, alive (doc 2.3, 2.4)', () => {
    const p = new Player();
    expect(p.position).toEqual({ x: 640, y: 400 });
    expect(p.position).toEqual({ x: ARENA.width / 2, y: ARENA.height / 2 });
    expect(p.radius).toBe(14);
    expect(p.alive).toBe(true);
    expect(p.getTarget()).toBeNull();
  });

  it('returns circle bounds at its position', () => {
    const p = new Player({ x: 100, y: 200 });
    expect(p.getBounds()).toEqual({ kind: 'circle', x: 100, y: 200, r: R });
  });

  it('does not move without a target', () => {
    const p = new Player();
    run(p, 1);
    expect(p.position).toEqual({ x: S.x, y: S.y });
  });

  describe('V4 movement (320 px/s, stops within 2 px)', () => {
    it('moves at 320 px/s toward the target', () => {
      const p = new Player();
      p.setTarget({ x: S.x + 1.5 * V, y: S.y });
      run(p, 1);
      expect(p.position.x).toBeCloseTo(S.x + 320, 5);
      expect(p.position.y).toBeCloseTo(S.y, 5);
    });

    it('moves in a straight line (diagonal)', () => {
      const p = new Player({ x: 100, y: 100 });
      p.setTarget({ x: 100 + 0.6 * 2 * V, y: 100 + 0.8 * 2 * V }); // 2V px away, direction (0.6, 0.8)
      run(p, 1);
      expect(p.position.x).toBeCloseTo(100 + 0.6 * V, 5);
      expect(p.position.y).toBeCloseTo(100 + 0.8 * V, 5);
    });

    it('reaches the target in distance / 320 s, stops within 2 px, and clears the target', () => {
      const p = new Player();
      const target = { x: S.x + V, y: S.y }; // V px -> 1 s
      p.setTarget(target);
      run(p, 1.05);
      expect(dist(p.position, target)).toBeLessThanOrEqual(2);
      expect(p.getTarget()).toBeNull();
      const stopped = { ...p.position };
      run(p, 1);
      expect(p.position).toEqual(stopped);
    });

    it('does not reach the target early', () => {
      const p = new Player();
      const target = { x: S.x + V, y: S.y };
      p.setTarget(target);
      run(p, 0.9);
      expect(dist(p.position, target)).toBeGreaterThan(2);
    });

    it('crosses the full arena width in about (width - 2r) / 320 s', () => {
      const p = new Player({ x: R, y: S.y });
      const target = { x: ARENA.width - R, y: S.y };
      p.setTarget(target);
      const t = (ARENA.width - 2 * R) / V;
      run(p, t * 0.95);
      expect(dist(p.position, target)).toBeGreaterThan(2);
      run(p, t * 0.1);
      expect(dist(p.position, target)).toBeLessThanOrEqual(2);
      expect(p.getTarget()).toBeNull();
    });

    it('a new target replaces the old one (held right button)', () => {
      const p = new Player();
      p.setTarget({ x: S.x + 1.5 * V, y: S.y });
      run(p, 0.5);
      const second = { x: S.x - 100, y: 100 };
      p.setTarget(second);
      run(p, 3);
      expect(dist(p.position, second)).toBeLessThanOrEqual(2);
    });

    it('stop() clears the target and halts movement', () => {
      const p = new Player();
      p.setTarget({ x: S.x + 1.5 * V, y: S.y });
      run(p, 0.5);
      p.stop();
      const at = { ...p.position };
      run(p, 1);
      expect(p.getTarget()).toBeNull();
      expect(p.position).toEqual(at);
    });

    it('a single large dt does not overshoot', () => {
      const p = new Player();
      p.setTarget({ x: S.x + 20, y: S.y });
      p.update(5);
      expect(p.position).toEqual({ x: S.x + 20, y: S.y });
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
      { x: -500, y: S.y },
      { x: ARENA.width + 5000, y: S.y },
      { x: S.x, y: -500 },
      { x: S.x, y: ARENA.height + 5000 },
      { x: -100, y: -100 },
      { x: ARENA.width + 1000, y: ARENA.height + 1000 },
      { x: -100, y: ARENA.height + 100 },
      { x: ARENA.width + 100, y: -100 },
    ])('target %o outside the arena keeps the whole circle inside', (target) => {
      const p = new Player();
      p.setTarget(target);
      for (let i = 0; i < 600; i++) {
        p.update(1 / 60);
        inside(p);
      }
      expect(p.getTarget()).toBeNull(); // clamped target is reachable, so the player stops
    });

    it.each([
      { target: { x: -1, y: -1 }, corner: { x: R, y: R } },
      { target: { x: 99999, y: -1 }, corner: { x: ARENA.width - R, y: R } },
      { target: { x: -1, y: 99999 }, corner: { x: R, y: ARENA.height - R } },
      { target: { x: 99999, y: 99999 }, corner: { x: ARENA.width - R, y: ARENA.height - R } },
    ])('can reach every corner of the 1280x800 arena: %o', ({ target, corner }) => {
      const p = new Player();
      p.setTarget(target);
      run(p, 5);
      expect(dist(p.position, corner)).toBeLessThanOrEqual(2);
      inside(p);
    });

    it('a start position outside the arena is clamped', () => {
      const p = new Player({ x: -50, y: 9999 });
      expect(p.position).toEqual({ x: R, y: ARENA.height - R });
    });

    it('stays inside with random targets and frame times', () => {
      let seed = 12345;
      const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
      const p = new Player();
      for (let i = 0; i < 2000; i++) {
        if (i % 20 === 0) {
          p.setTarget({ x: rng() * (ARENA.width + 1000) - 500, y: rng() * (ARENA.height + 1000) - 500 });
        }
        p.update(rng() * 0.1);
        inside(p);
      }
    });
  });
});
