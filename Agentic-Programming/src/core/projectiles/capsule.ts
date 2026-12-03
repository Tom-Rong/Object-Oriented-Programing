import type { CapsuleBounds } from '../CollisionSystem';
import type { Vec2 } from '../interfaces';

/** Unit vector along `v`; points right when `v` has no length. */
export function unitVector(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  return len > 0 ? { x: v.x / len, y: v.y / len } : { x: 1, y: 0 };
}

/**
 * Half of a capsule's inner line, along the unit vector `axis`. `length` and `thickness` are the
 * full size, rounded ends included (doc 2.8).
 */
export function halfLine(axis: Vec2, length: number, thickness: number): Vec2 {
  const half = (length - thickness) / 2;
  return { x: axis.x * half, y: axis.y * half };
}

/** How far a capsule reaches from its center along the unit vector `normal` (doc 2.8 Start position). */
export function capsuleExtent(half: Vec2, r: number, normal: Vec2): number {
  return Math.abs(half.x * normal.x + half.y * normal.y) + r;
}

/** Capsule around `center`, from `center - half` (a) to `center + half` (b). */
export function capsuleAt(center: Vec2, half: Vec2, r: number): CapsuleBounds {
  return {
    kind: 'capsule',
    ax: center.x - half.x, ay: center.y - half.y,
    bx: center.x + half.x, by: center.y + half.y,
    r,
  };
}
