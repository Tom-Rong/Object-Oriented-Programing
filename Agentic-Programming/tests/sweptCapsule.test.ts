import { CollisionSystem, type CapsuleBounds } from '../src/core/CollisionSystem';
import type { Vec2 } from '../src/core/interfaces';
import { seededRng } from './helpers';

const cs = new CollisionSystem();
const P = { x: 640, y: 400 };
const STILL = { x: 0, y: 0 };
/** Horizontal capsule, inner line from (600, 400) to (680, 400), radius 8. */
const H_CAP: CapsuleBounds = { kind: 'capsule', ax: 600, ay: 400, bx: 680, by: 400, r: 8 };
const at = (x: number, y: number): Vec2 => ({ x, y });
const still = (p: Vec2, c: CapsuleBounds = H_CAP) => cs.sweptCircleCapsule(p, p, 14, c, STILL);

describe('sweptCircleCapsule, nothing moving (doc 2.8)', () => {
  it('touching counts, just outside does not: both sides and both rounded ends', () => {
    for (const p of [at(640, 422), at(640, 378), at(702, 400), at(578, 400)]) expect(still(p)).toBe(true);
    for (const p of [at(640, 422.01), at(640, 377.99), at(702.01, 400), at(577.99, 400)]) expect(still(p)).toBe(false);
  });

  it('the ends are round, not square', () => {
    const d = 22 / Math.SQRT2;
    expect(still(at(680 + d - 0.01, 400 + d - 0.01))).toBe(true);
    expect(still(at(680 + d + 0.01, 400 + d + 0.01))).toBe(false); // a square corner would hit
  });

  it('player on the inner line is a hit; a capsule of length 0 is a circle', () => {
    expect(still(at(650, 400))).toBe(true);
    const dot: CapsuleBounds = { kind: 'capsule', ax: 640, ay: 400, bx: 640, by: 400, r: 8 };
    expect(still(at(662, 400), dot)).toBe(true);
    expect(still(at(662.01, 400), dot)).toBe(false);
  });
});

describe('sweptCircleCapsule, moving (F3)', () => {
  it('crossing the whole capsule in one frame is a hit, even with both ends far away', () => {
    expect(cs.sweptCircleCapsule(at(640, -600), at(640, 1400), 14, H_CAP, STILL)).toBe(true); // player moves
    expect(cs.sweptCircleCapsule(P, P, 14, { ...H_CAP, ay: 1400, by: 1400 }, at(0, 2000))).toBe(true); // capsule moves
    expect(cs.sweptCircleCapsule(at(640, 300), at(640, 500), 14, { ...H_CAP, ay: 300, by: 300 }, at(0, -200))).toBe(true);
  });

  it('moving past an end at exactly 22 px hits, at 22.01 px misses', () => {
    expect(cs.sweptCircleCapsule(at(702, 0), at(702, 800), 14, H_CAP, STILL)).toBe(true);
    expect(cs.sweptCircleCapsule(at(702.01, 0), at(702.01, 800), 14, H_CAP, STILL)).toBe(false);
  });

  it('motion parallel to the capsule: along its line hits, alongside misses, and stopping short misses', () => {
    expect(cs.sweptCircleCapsule(at(0, 400), at(1200, 400), 14, H_CAP, STILL)).toBe(true);
    expect(cs.sweptCircleCapsule(at(0, 422.01), at(1200, 422.01), 14, H_CAP, STILL)).toBe(false);
    expect(cs.sweptCircleCapsule(at(0, 400), at(577.99, 400), 14, H_CAP, STILL)).toBe(false);
  });

  it('moving together keeps the distance: no hit', () => {
    expect(cs.sweptCircleCapsule(at(640, 300), at(640, 500), 14, { ...H_CAP, ay: 600, by: 600 }, at(0, 200))).toBe(false);
  });

  it('starting in contact and leaving is a hit', () => {
    expect(cs.sweptCircleCapsule(at(640, 420), at(640, 600), 14, H_CAP, STILL)).toBe(true);
  });
});

/** Distance from p to segment a-b, written differently from the code under test. */
function pointToSegment(p: Vec2, ax: number, ay: number, bx: number, by: number): number {
  const len = Math.hypot(bx - ax, by - ay);
  if (len === 0) return Math.hypot(p.x - ax, p.y - ay);
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const along = (p.x - ax) * ux + (p.y - ay) * uy;
  if (along < 0) return Math.hypot(p.x - ax, p.y - ay);
  if (along > len) return Math.hypot(p.x - bx, p.y - by);
  return Math.abs((p.x - ax) * uy - (p.y - ay) * ux);
}

describe('brute force (V17): random motions compared with many small time steps', () => {
  const STEPS = 400;

  it.each([
    ['Lance in game range', 90, 5, 40, 60],
    ['Wave in game range', 144, 8, 30, 100],
    ['short and very fast', 20, 6, 600, 200],
    ['any size, any speed', 200, 10, 300, 200],
  ])('%s', (_name, lineLength, r, maxMove, spread) => {
    const rng = seededRng(lineLength * 31 + r);
    const rand = (m: number) => (rng() * 2 - 1) * m;
    let hits = 0;
    let misses = 0;
    let unclear = 0;
    for (let i = 0; i < 5000; i++) {
      const angle = rng() * Math.PI * 2;
      const hx = (Math.cos(angle) * lineLength) / 2;
      const hy = (Math.sin(angle) * lineLength) / 2;
      const c1 = at(rand(spread), rand(spread));
      const move = at(rand(maxMove), rand(maxMove));
      const c0 = at(c1.x - move.x, c1.y - move.y);
      const p0 = at(rand(spread), rand(spread));
      const p1 = at(p0.x + rand(30), p0.y + rand(30));
      const cap: CapsuleBounds = { kind: 'capsule', ax: c1.x - hx, ay: c1.y - hy, bx: c1.x + hx, by: c1.y + hy, r };
      let best = Infinity;
      for (let k = 0; k <= STEPS; k++) {
        const t = k / STEPS;
        const cx = c0.x + move.x * t;
        const cy = c0.y + move.y * t;
        const p = at(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t);
        best = Math.min(best, pointToSegment(p, cx - hx, cy - hy, cx + hx, cy + hy));
      }
      const limit = 14 + r;
      // Between two samples the distance can shrink by at most half a step of relative travel.
      const slack = Math.hypot(p1.x - p0.x - move.x, p1.y - p0.y - move.y) / STEPS / 2 + 1e-9;
      const got = cs.sweptCircleCapsule(p0, p1, 14, cap, move);
      const swapped = cs.sweptCircleCapsule(p0, p1, 14, { ...cap, ax: cap.bx, ay: cap.by, bx: cap.ax, by: cap.ay }, move);
      expect(swapped).toBe(got);
      if (best <= limit - 1e-9) { expect(got).toBe(true); hits++; }
      else if (best > limit + slack) { expect(got).toBe(false); misses++; }
      else unclear++;
    }
    expect(hits).toBeGreaterThan(300);
    expect(misses).toBeGreaterThan(300);
    expect(unclear).toBeLessThan(100);
  });
});
