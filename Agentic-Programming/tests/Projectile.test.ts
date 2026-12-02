import { Projectile } from '../src/core/Projectile';
import { Hazard } from '../src/core/Hazard';
import { Entity } from '../src/core/Entity';
import { ARENA, PROJECTILE } from '../src/core/config';

const W = ARENA.width;
const H = ARENA.height;
const M = PROJECTILE.outsideMargin; // 20
const R = PROJECTILE.radius; // 6
const LIMIT = M + R; // center distance past the edge at which the circle is fully beyond the margin

describe('Projectile (doc 2.3, 3.2)', () => {
  it('is a lethal Hazard/Entity with radius 6 and circle bounds at its center', () => {
    const p = new Projectile({ x: 10, y: 20 }, { x: 1, y: 0 });
    expect(p).toBeInstanceOf(Hazard);
    expect(p).toBeInstanceOf(Entity);
    expect(p.lethal).toBe(true);
    expect(p.radius).toBe(6);
    expect(p.getBounds()).toEqual({ kind: 'circle', x: 10, y: 20, r: 6 });
  });

  it('moves in a straight line with a fixed velocity', () => {
    const p = new Projectile({ x: 0, y: 0 }, { x: 180, y: -90 });
    p.update(0.5);
    expect(p.position).toEqual({ x: 90, y: -45 });
    p.update(0.5);
    expect(p.position).toEqual({ x: 180, y: -90 });
    expect(p.velocity).toEqual({ x: 180, y: -90 });
  });

  it('copies its velocity (external mutation does not change it)', () => {
    const v = { x: 5, y: 5 };
    const p = new Projectile({ x: 0, y: 0 }, v);
    v.x = 999;
    expect(p.velocity).toEqual({ x: 5, y: 5 });
  });

  it('does not move for dt <= 0', () => {
    const p = new Projectile({ x: 5, y: 5 }, { x: 100, y: 100 });
    p.update(0);
    p.update(-1);
    expect(p.position).toEqual({ x: 5, y: 5 });
  });

  describe('isOutside (V7: arena + 20 px margin, F5)', () => {
    const at = (x: number, y: number) => new Projectile({ x, y }, { x: 0, y: 0 });

    it('is inside anywhere in the arena, on its edges and in the margin', () => {
      for (const [x, y] of [[640, 400], [0, 0], [W, H], [-10, 400], [W + 15, 400], [640, -LIMIT], [640, H + LIMIT]]) {
        expect(at(x, y).isOutside(ARENA)).toBe(false);
      }
    });

    it('left edge: removed only once fully past -20 px', () => {
      expect(at(-LIMIT, 400).isOutside(ARENA)).toBe(false);
      expect(at(-LIMIT - 0.01, 400).isOutside(ARENA)).toBe(true);
    });
    it('right edge', () => {
      expect(at(W + LIMIT, 400).isOutside(ARENA)).toBe(false);
      expect(at(W + LIMIT + 0.01, 400).isOutside(ARENA)).toBe(true);
    });
    it('top edge', () => {
      expect(at(640, -LIMIT).isOutside(ARENA)).toBe(false);
      expect(at(640, -LIMIT - 0.01).isOutside(ARENA)).toBe(true);
    });
    it('bottom edge', () => {
      expect(at(640, H + LIMIT).isOutside(ARENA)).toBe(false);
      expect(at(640, H + LIMIT + 0.01).isOutside(ARENA)).toBe(true);
    });
    it('all four corners: inside at the limit, outside just past it', () => {
      for (const [cx, cy, sx, sy] of [[0, 0, -1, -1], [W, 0, 1, -1], [0, H, -1, 1], [W, H, 1, 1]]) {
        expect(at(cx + sx * LIMIT, cy + sy * LIMIT).isOutside(ARENA)).toBe(false);
        expect(at(cx + sx * (LIMIT + 0.01), cy + sy * (LIMIT + 0.01)).isOutside(ARENA)).toBe(true);
      }
    });

    it('a projectile flying off each edge is eventually reported outside', () => {
      const dirs = [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: -1, y: -1 }];
      for (const d of dirs) {
        const p = new Projectile({ x: 640, y: 400 }, { x: d.x * 180, y: d.y * 180 });
        let t = 0;
        while (!p.isOutside(ARENA) && t < 20) { p.update(0.05); t += 0.05; }
        expect(p.isOutside(ARENA)).toBe(true);
        expect(t).toBeLessThan(5);
      }
    });
  });
});
