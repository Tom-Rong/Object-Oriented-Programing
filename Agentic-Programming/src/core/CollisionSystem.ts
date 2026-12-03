import type { Bounds, Vec2 } from './interfaces';

export type CircleBounds = Extract<Bounds, { kind: 'circle' }>;
/** Rect bounds: x/y is the TOP-LEFT corner, w/h the size. */
export type RectBounds = Extract<Bounds, { kind: 'rect' }>;
/** Ring bounds (doc 3.1 v7): x/y is the CENTER, r the radius to the MIDDLE of the band, thickness the band width. */
export type RingBounds = Extract<Bounds, { kind: 'ring' }>;

/** Capsule bounds (doc 2.8): every point within `r` of the segment a-b. */
export type CapsuleBounds = Extract<Bounds, { kind: 'capsule' }>;
/** The shapes a projectile can have (doc 2.8 "Hit shapes"). */
export type ProjectileBounds = CircleBounds | CapsuleBounds;

/**
 * Doc 3.2: geometry tests and hit reporting (circle-circle, circle-rect, circle-ring, swept).
 * circle-ring is player vs stun wall (doc 2.4 v7); circle-circle and the swept tests are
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

  /**
   * Doc 2.6 F3 + 2.8: a circle moves from `start` to `end` while a capsule moves by `move`, without
   * turning, to `capsuleEnd`. Seen from the capsule, the circle's center moves along one line
   * segment; it is a hit if that segment comes within the sum of the radii of the capsule's segment.
   */
  sweptCircleCapsule(start: Vec2, end: Vec2, radius: number, capsuleEnd: CapsuleBounds, move: Vec2): boolean {
    const limit = radius + capsuleEnd.r;
    const distSq = this.segmentDistanceSq(
      start.x + move.x, start.y + move.y, end.x, end.y,
      capsuleEnd.ax, capsuleEnd.ay, capsuleEnd.bx, capsuleEnd.by,
    );
    return distSq <= limit * limit;
  }

  /**
   * Swept check of a moving circle (the player) against any projectile shape. `shapeEnd` is the
   * shape at the end of the frame and `move` how far it moved during the frame.
   */
  sweptCircleShape(start: Vec2, end: Vec2, radius: number, shapeEnd: ProjectileBounds, move: Vec2): boolean {
    switch (shapeEnd.kind) {
      case 'circle': {
        const shapeStart = { x: shapeEnd.x - move.x, y: shapeEnd.y - move.y };
        return this.sweptCircleCircle(start, end, shapeStart, shapeEnd, radius + shapeEnd.r);
      }
      case 'capsule':
        return this.sweptCircleCapsule(start, end, radius, shapeEnd, move);
    }
  }

  /** Squared distance between segments p-q and a-b; 0 when they cross. Zero-length segments are fine. */
  private segmentDistanceSq(
    px: number, py: number, qx: number, qy: number,
    ax: number, ay: number, bx: number, by: number,
  ): number {
    const aSide = this.side(px, py, qx, qy, ax, ay);
    const bSide = this.side(px, py, qx, qy, bx, by);
    const pSide = this.side(ax, ay, bx, by, px, py);
    const qSide = this.side(ax, ay, bx, by, qx, qy);
    // Each segment's ends lie on opposite sides of the other segment's line: they cross.
    if (aSide * bSide < 0 && pSide * qSide < 0) return 0;
    // Otherwise the closest pair always includes an end point of one of the segments.
    return Math.min(
      this.pointSegmentDistanceSq(px, py, ax, ay, bx, by),
      this.pointSegmentDistanceSq(qx, qy, ax, ay, bx, by),
      this.pointSegmentDistanceSq(ax, ay, px, py, qx, qy),
      this.pointSegmentDistanceSq(bx, by, px, py, qx, qy),
    );
  }

  /** Sign tells on which side of the line p-q the point c lies (0 = on the line). */
  private side(px: number, py: number, qx: number, qy: number, cx: number, cy: number): number {
    return (qx - px) * (cy - py) - (qy - py) * (cx - px);
  }

  private pointSegmentDistanceSq(cx: number, cy: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    let t = 0;
    if (lengthSq > 0) t = Math.min(1, Math.max(0, ((cx - ax) * dx + (cy - ay) * dy) / lengthSq));
    const ex = cx - (ax + dx * t);
    const ey = cy - (ay + dy * t);
    return ex * ex + ey * ey;
  }
}
