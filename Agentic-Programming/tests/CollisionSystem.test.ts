import { CollisionSystem, type CircleBounds, type RectBounds } from '../src/core/CollisionSystem';

const cs = new CollisionSystem();
const circle = (x: number, y: number, r: number): CircleBounds => ({ kind: 'circle', x, y, r });
const rect = (x: number, y: number, w: number, h: number): RectBounds => ({ kind: 'rect', x, y, w, h });

describe('CollisionSystem', () => {
  describe('closestPointOnRect', () => {
    const r = rect(10, 20, 30, 40); // x 10..40, y 20..60
    it('returns the point itself when inside', () => {
      expect(cs.closestPointOnRect(r, { x: 25, y: 30 })).toEqual({ x: 25, y: 30 });
    });
    it('clamps to an edge or a corner when outside', () => {
      expect(cs.closestPointOnRect(r, { x: 0, y: 30 })).toEqual({ x: 10, y: 30 });
      expect(cs.closestPointOnRect(r, { x: 25, y: 100 })).toEqual({ x: 25, y: 60 });
      expect(cs.closestPointOnRect(r, { x: 100, y: -5 })).toEqual({ x: 40, y: 20 });
    });
  });

  describe('circleRect (rect x/y = top-left)', () => {
    const r = rect(0, 0, 10, 10);
    it('hits when the circle center is inside the rect', () => {
      expect(cs.circleRect(circle(5, 5, 1), r)).toBe(true);
    });
    it('hits when the circle overlaps an edge', () => {
      expect(cs.circleRect(circle(-3, 5, 4), r)).toBe(true);
      expect(cs.circleRect(circle(5, 13, 4), r)).toBe(true);
    });
    it('touching an edge exactly counts as contact', () => {
      expect(cs.circleRect(circle(-4, 5, 4), r)).toBe(true);
      expect(cs.circleRect(circle(14, 5, 4), r)).toBe(true);
    });
    it('misses just outside an edge', () => {
      expect(cs.circleRect(circle(-4.001, 5, 4), r)).toBe(false);
      expect(cs.circleRect(circle(5, 14.001, 4), r)).toBe(false);
    });
    it('uses the true corner distance, not the expanded box', () => {
      // Inside the rect grown by r on every side, but 11.3 px from the corner.
      expect(cs.circleRect(circle(-8, -8, 10), r)).toBe(false);
      // Exactly 10 px from the corner (6-8-10 triangle).
      expect(cs.circleRect(circle(-6, -8, 10), r)).toBe(true);
      expect(cs.circleRect(circle(16, 18, 10), r)).toBe(true);
      expect(cs.circleRect(circle(16.1, 18.1, 10), r)).toBe(false);
    });
    it('hits when the circle fully contains the rect', () => {
      expect(cs.circleRect(circle(5, 5, 100), r)).toBe(true);
    });
    it('works with a zero-size rect (a point)', () => {
      expect(cs.circleRect(circle(3, 4, 5), rect(0, 0, 0, 0))).toBe(true);
      expect(cs.circleRect(circle(3, 4, 4.9), rect(0, 0, 0, 0))).toBe(false);
    });
    it('works with the player (r 14) against a 32x32 wall', () => {
      const wall = rect(684, 384, 32, 32);
      expect(cs.circleRect(circle(670, 400, 14), wall)).toBe(true);
      expect(cs.circleRect(circle(669.9, 400, 14), wall)).toBe(false);
    });
  });

  describe('rectRect', () => {
    const a = rect(0, 0, 32, 32);
    it('detects overlap and containment', () => {
      expect(cs.rectRect(a, rect(16, 16, 32, 32))).toBe(true);
      expect(cs.rectRect(a, rect(8, 8, 4, 4))).toBe(true);
      expect(cs.rectRect(a, a)).toBe(true);
    });
    it('rects that only share an edge or a corner do not overlap', () => {
      expect(cs.rectRect(a, rect(32, 0, 32, 32))).toBe(false);
      expect(cs.rectRect(a, rect(0, 32, 32, 32))).toBe(false);
      expect(cs.rectRect(a, rect(32, 32, 32, 32))).toBe(false);
    });
    it('separated rects do not overlap', () => {
      expect(cs.rectRect(a, rect(100, 0, 32, 32))).toBe(false);
      expect(cs.rectRect(a, rect(0, -40, 32, 32))).toBe(false);
    });
  });
});
