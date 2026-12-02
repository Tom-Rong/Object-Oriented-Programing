import type { Bounds, Vec2 } from './interfaces';

export type CircleBounds = Extract<Bounds, { kind: 'circle' }>;
/** Rect bounds: x/y is the TOP-LEFT corner, w/h the size. */
export type RectBounds = Extract<Bounds, { kind: 'rect' }>;

/**
 * Doc 3.2: geometry tests and hit reporting.
 * circle-rect (player vs stun wall), rect-rect (wall placement), and, from backlog item 4,
 * circle-circle and the swept circle-circle test (player vs projectile, F3).
 * Touching counts as contact (distance == radius sum is a hit) in every test except rectRect.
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

  /** True when two rects share interior area (rects that only share an edge do not overlap). */
  rectRect(a: RectBounds, b: RectBounds): boolean {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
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
