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

describe('CollisionSystem (backlog item 4)', () => {
  describe('circleCircle', () => {
    it('hits when overlapping, including concentric and contained circles', () => {
      expect(cs.circleCircle(circle(0, 0, 14), circle(10, 0, 6))).toBe(true);
      expect(cs.circleCircle(circle(5, 5, 14), circle(5, 5, 6))).toBe(true);
      expect(cs.circleCircle(circle(0, 0, 100), circle(30, 40, 1))).toBe(true);
    });
    it('touching exactly (distance == r1 + r2 = 20) is a hit', () => {
      expect(cs.circleCircle(circle(0, 0, 14), circle(20, 0, 6))).toBe(true);
      expect(cs.circleCircle(circle(0, 0, 14), circle(12, 16, 6))).toBe(true); // 3-4-5 triangle
    });
    it('misses just beyond the radius sum (20.01 px)', () => {
      expect(cs.circleCircle(circle(0, 0, 14), circle(20.01, 0, 6))).toBe(false);
      expect(cs.circleCircle(circle(0, 0, 14), circle(0, -20.01, 6))).toBe(false);
    });
    it('is symmetric and handles zero radii', () => {
      const a = circle(1, 2, 3), b = circle(4, 6, 2);
      expect(cs.circleCircle(a, b)).toBe(cs.circleCircle(b, a));
      expect(cs.circleCircle(circle(0, 0, 0), circle(0, 0, 0))).toBe(true);
      expect(cs.circleCircle(circle(0, 0, 0), circle(0.1, 0, 0))).toBe(false);
    });
  });

  describe('sweptCircleCircle (F3)', () => {
    const P = { x: 640, y: 400 };
    it('both static: same as circleCircle', () => {
      expect(cs.sweptCircleCircle(P, P, { x: 660, y: 400 }, { x: 660, y: 400 }, 20)).toBe(true);
      expect(cs.sweptCircleCircle(P, P, { x: 660.01, y: 400 }, { x: 660.01, y: 400 }, 20)).toBe(false);
    });
    it('catches a pass-through when both endpoints are far away (tunneling)', () => {
      expect(cs.sweptCircleCircle(P, P, { x: 140, y: 400 }, { x: 1140, y: 400 }, 20)).toBe(true);
    });
    it('closest approach exactly 20 px is a hit, 20.01 px is not', () => {
      expect(cs.sweptCircleCircle(P, P, { x: 540, y: 420 }, { x: 740, y: 420 }, 20)).toBe(true);
      expect(cs.sweptCircleCircle(P, P, { x: 540, y: 420.01 }, { x: 740, y: 420.01 }, 20)).toBe(false);
      expect(cs.sweptCircleCircle(P, P, { x: 540, y: 379.99 }, { x: 740, y: 379.99 }, 20)).toBe(false);
    });
    it('uses the closest point inside the frame only (t clamped to [0, 1])', () => {
      // Moving away: closest at t = 0, 25 px.
      expect(cs.sweptCircleCircle(P, P, { x: 665, y: 400 }, { x: 700, y: 400 }, 20)).toBe(false);
      // Approaching but stopping short: closest at t = 1, 21 px; then exactly 20 px.
      expect(cs.sweptCircleCircle(P, P, { x: 700, y: 400 }, { x: 661, y: 400 }, 20)).toBe(false);
      expect(cs.sweptCircleCircle(P, P, { x: 700, y: 400 }, { x: 660, y: 400 }, 20)).toBe(true);
    });
    it('accounts for both moving at the same time: crossing paths at different times is a miss', () => {
      // A reaches (100, 0) at t = 1, B passes (100, 0) at t = 0.5. Closest approach ~35.4 px.
      expect(cs.sweptCircleCircle({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: -50 }, { x: 100, y: 50 }, 20)).toBe(false);
      // B arrives at (100, 0) together with A: hit.
      expect(cs.sweptCircleCircle({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: -100 }, { x: 100, y: 0 }, 20)).toBe(true);
    });
    it('both moving with the same velocity keep their distance', () => {
      expect(cs.sweptCircleCircle({ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 0, y: 21 }, { x: 500, y: 21 }, 20)).toBe(false);
      expect(cs.sweptCircleCircle({ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 0, y: 20 }, { x: 500, y: 20 }, 20)).toBe(true);
    });
    it('is symmetric in A and B', () => {
      const a0 = { x: 0, y: 0 }, a1 = { x: 30, y: 10 }, b0 = { x: 80, y: -40 }, b1 = { x: -20, y: 60 };
      expect(cs.sweptCircleCircle(a0, a1, b0, b1, 20)).toBe(cs.sweptCircleCircle(b0, b1, a0, a1, 20));
    });
  });
});
