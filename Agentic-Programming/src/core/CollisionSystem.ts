import type { Bounds, Vec2 } from './interfaces';

export type CircleBounds = Extract<Bounds, { kind: 'circle' }>;
/** Rect bounds: x/y is the TOP-LEFT corner, w/h the size. */
export type RectBounds = Extract<Bounds, { kind: 'rect' }>;
/** Ring bounds (doc 3.1 v7): x/y is the CENTER, r the radius to the MIDDLE of the band, thickness the band width. */
export type RingBounds = Extract<Bounds, { kind: 'ring' }>;

/**
 * Doc 3.2: geometry tests and hit reporting (circle-circle, circle-rect, circle-ring, swept).
 * circle-ring is player vs stun wall (doc 2.4 v7); circle-circle and the swept test are
 * player vs projectile (F3). circle-rect is kept for the `rect` Bounds kind (doc 3.3 UML).
 * Touching counts as contact (distance == limit is a hit) in every test.
 */
export class CollisionSystem {
  /** Point of the rect closest to `p` (equal to `p` when `p` is inside or on the rect). */
  closestPointOnRect(r: RectBounds, p: Vec2): Vec2 {
    return {
      x: Math.min(Math.max(p.x, r.x), r.x + r.w),
      y: Math.min(Math.max(p.y, r.y), r.y + r.h),
    };
  }

  /** True when the circle overlaps or touches the rect. */
  circleRect(c: CircleBounds, r: RectBounds): boolean {
    const q = this.closestPointOnRect(r, c);
    const dx = c.x - q.x;
    const dy = c.y - q.y;
    return dx * dx + dy * dy <= c.r * c.r;
  }

  /**
   * Doc 2.4 v7 touch rule: true when the circle overlaps or touches the ring's band, i.e.
   * `abs(distance(circle, ring center) - ring.r) <= circle.r + ring.thickness / 2`.
   * Works from inside and from outside; the open inside of the ring is not a hit.
   */
  circleRing(c: CircleBounds, ring: RingBounds): boolean {
    const d = Math.hypot(c.x - ring.x, c.y - ring.y);
    return Math.abs(d - ring.r) <= c.r + ring.thickness / 2;
  }

  /** True when two circles overlap or touch (center distance <= r1 + r2). */
  circleCircle(a: CircleBounds, b: CircleBounds): boolean {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const rs = a.r + b.r;
    return dx * dx + dy * dy <= rs * rs;
  }

  /**
   * Doc 2.6 F3: both centers move linearly during the frame, A from `aStart` to `aEnd` and B from
   * `bStart` to `bEnd` over the same time. True when their closest distance at any time in the
   * frame (t in [0, 1]) is <= `rSum`. Works in the relative frame: d(t) = d0 + t * (d1 - d0).
   */
  sweptCircleCircle(aStart: Vec2, aEnd: Vec2, bStart: Vec2, bEnd: Vec2, rSum: number): boolean {
    const d0x = aStart.x - bStart.x;
    const d0y = aStart.y - bStart.y;
    const vx = (aEnd.x - bEnd.x) - d0x;
    const vy = (aEnd.y - bEnd.y) - d0y;
    const vv = vx * vx + vy * vy;
    let t = 0;
    if (vv > 0) t = Math.min(1, Math.max(0, -(d0x * vx + d0y * vy) / vv));
    const cx = d0x + vx * t;
    const cy = d0y + vy * t;
    return cx * cx + cy * cy <= rSum * rSum;
  }
}
