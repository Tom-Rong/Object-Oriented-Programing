import type { Bounds, Vec2 } from './interfaces';

export type CircleBounds = Extract<Bounds, { kind: 'circle' }>;
/** Rect bounds: x/y is the TOP-LEFT corner, w/h the size. */
export type RectBounds = Extract<Bounds, { kind: 'rect' }>;

/**
 * Doc 3.2: geometry tests and hit reporting.
 * Backlog item 3 scope: circle-rect (player vs stun wall) and rect-rect (wall placement).
 * circleCircle and sweptCircleCircle are added with projectiles in backlog item 4.
 * Touching counts as contact (distance == radius is a hit) for circle-rect.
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
}
