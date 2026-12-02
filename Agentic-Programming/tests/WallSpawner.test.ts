import { WallSpawner } from '../src/core/WallSpawner';
import { StunWall } from '../src/core/StunWall';
import { CollisionSystem } from '../src/core/CollisionSystem';
import { ARENA, WALL } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';
import { dist, scriptedRng, seededRng } from './helpers';

// rng() -> angle = rng() * 2*PI. 0 = right (+x), 0.25 = down (+y), 0.5 = left, 0.75 = up.
const RIGHT = 0, DOWN = 0.25, LEFT = 0.5, UP = 0.75;
const cs = new CollisionSystem();

function fullyInside(w: StunWall): boolean {
  const b = w.getBounds();
  return b.x >= 0 && b.y >= 0 && b.x + b.w <= ARENA.width && b.y + b.h <= ARENA.height;
}

describe('WallSpawner (doc 2.4, V13)', () => {
  it('uses the doc values (v5): 10.0 s, 120 px, 32 px, max 1, 8 retries, 4.0 s lifetime', () => {
    const s = new WallSpawner();
    expect(s.interval).toBe(10.0);
    expect(s.distance).toBe(120);
    expect(s.size).toBe(32);
    expect(s.maxWalls).toBe(1);
    expect(s.maxRetries).toBe(8);
    expect(WALL.lifetime).toBe(4.0);
  });

  describe('timing (v4): check every 10 s, first check at 10.0 s', () => {
    it('is due at exactly 10.0 s, not before', () => {
      const s = new WallSpawner();
      for (let i = 0; i < 19; i++) expect(s.update(0.5)).toBe(false); // t = 9.5
      expect(s.update(0.4)).toBe(false); // t = 9.9
      expect(s.update(0.1)).toBe(true); // t = 10.0
      expect(s.update(0.5)).toBe(false);
    });

    it('is not due at the old v3 times (3, 6, 9 s)', () => {
      const s = new WallSpawner();
      expect(s.update(3)).toBe(false);
      expect(s.update(3)).toBe(false);
      expect(s.update(3)).toBe(false); // t = 9
      expect(s.update(1)).toBe(true); // t = 10
    });

    it('fires at 10, 20, 30 ... with 60 fps frames (6 times in 60 s)', () => {
      const s = new WallSpawner();
      const dt = 1 / 60;
      const times: number[] = [];
      for (let i = 1; i <= 60 * 60 + 1; i++) if (s.update(dt)) times.push(i * dt);
      expect(times).toHaveLength(6);
      times.forEach((t, k) => expect(t).toBeCloseTo(10 * (k + 1), 1));
    });

    it('a long frame does not lose checks (catches up one per frame)', () => {
      const s = new WallSpawner();
      expect(s.update(25)).toBe(true); // 10 s
      expect(s.update(0)).toBe(true); // 20 s
      expect(s.update(0)).toBe(false); // remaining 5 s
    });

    it('the interval is configurable (not hard-coded)', () => {
      const s = new WallSpawner(3);
      expect(s.update(2.9)).toBe(false);
      expect(s.update(0.1)).toBe(true);
    });
  });

  describe('spawn position: 120 px from the player', () => {
    it('places the center 120 px away at the rng angle', () => {
      const s = new WallSpawner();
      const p = { x: 640, y: 400 };
      const cases: Array<[number, Vec2]> = [
        [RIGHT, { x: 760, y: 400 }], [DOWN, { x: 640, y: 520 }],
        [LEFT, { x: 520, y: 400 }], [UP, { x: 640, y: 280 }],
      ];
      for (const [r, expected] of cases) {
        const w = s.spawn(p, [], ARENA, () => r)!;
        expect(w).toBeInstanceOf(StunWall);
        expect(w.position.x).toBeCloseTo(expected.x, 9);
        expect(w.position.y).toBeCloseTo(expected.y, 9);
        expect(w.w).toBe(32);
        expect(w.remaining).toBe(4);
        expect(w.spent).toBe(false);
      }
    });

    it('is always 120 px from the player for any rng value', () => {
      const s = new WallSpawner();
      const p = { x: 640, y: 400 };
      for (let i = 0; i < 100; i++) {
        const w = s.spawn(p, [], ARENA, () => i / 100)!;
        expect(dist(w.position, p)).toBeCloseTo(120, 9);
      }
    });

    it('leaves about 83 px of open space between the player and the new wall', () => {
      const s = new WallSpawner();
      const p = { x: 640, y: 400 };
      for (let i = 0; i < 100; i++) {
        const w = s.spawn(p, [], ARENA, () => i / 100)!;
        const q = cs.closestPointOnRect(w.getBounds(), p);
        expect(dist(q, p) - 14).toBeGreaterThanOrEqual(120 - 14 - Math.SQRT2 * 16 - 1e-9);
      }
    });
  });

  describe('must fit in the arena', () => {
    it('retries when the first angle is outside (left edge)', () => {
      const s = new WallSpawner();
      const rng = scriptedRng([LEFT, RIGHT]);
      const w = s.spawn({ x: 50, y: 400 }, [], ARENA, rng)!;
      expect(rng.calls).toBe(2);
      expect(w.position.x).toBeCloseTo(170, 9);
      expect(fullyInside(w)).toBe(true);
    });

    it('a wall touching the arena edge exactly is inside', () => {
      const s = new WallSpawner();
      const w = s.spawn({ x: 136, y: 400 }, [], ARENA, () => LEFT)!;
      expect(w).not.toBeNull();
      expect(w.getBounds().x).toBe(0);
      expect(fullyInside(w)).toBe(true);
    });

    it('rejects a wall that sticks out by less than its half size', () => {
      const s = new WallSpawner();
      // Center at x = 10: inside the arena but its left half is outside.
      const rng = scriptedRng([LEFT, DOWN]);
      const w = s.spawn({ x: 130, y: 400 }, [], ARENA, rng)!;
      expect(rng.calls).toBe(2);
      expect(w.position.y).toBeCloseTo(520, 9);
    });

    it('top-left corner: skips outside angles and finds the diagonal', () => {
      const s = new WallSpawner();
      const rng = scriptedRng([LEFT, UP, 0.625, 0.125]);
      const w = s.spawn({ x: 14, y: 14 }, [], ARENA, rng)!;
      expect(rng.calls).toBe(4);
      expect(w.position.x).toBeCloseTo(14 + 120 * Math.SQRT1_2, 9);
      expect(w.position.y).toBeCloseTo(14 + 120 * Math.SQRT1_2, 9);
      expect(fullyInside(w)).toBe(true);
    });

    it('bottom-right corner: only up-left angles fit', () => {
      const s = new WallSpawner();
      const rng = scriptedRng([RIGHT, DOWN, 0.625]);
      const p = { x: ARENA.width - 14, y: ARENA.height - 14 };
      const w = s.spawn(p, [], ARENA, rng)!;
      expect(rng.calls).toBe(3);
      expect(fullyInside(w)).toBe(true);
      expect(dist(w.position, p)).toBeCloseTo(120, 9);
    });

    it('skips (null) after the first angle and 8 retries all fail (9 rng calls)', () => {
      const s = new WallSpawner();
      const rng = scriptedRng(Array(20).fill(LEFT));
      expect(s.spawn({ x: 14, y: 400 }, [], ARENA, rng)).toBeNull();
      expect(rng.calls).toBe(9);
    });

    it('succeeds on the last (8th) retry', () => {
      const s = new WallSpawner();
      const rng = scriptedRng([...Array(8).fill(LEFT), RIGHT]);
      const w = s.spawn({ x: 14, y: 400 }, [], ARENA, rng);
      expect(w).not.toBeNull();
      expect(rng.calls).toBe(9);
    });

    it('does not try a 10th angle even if it would fit', () => {
      const s = new WallSpawner();
      const rng = scriptedRng([...Array(9).fill(LEFT), RIGHT]);
      expect(s.spawn({ x: 14, y: 400 }, [], ARENA, rng)).toBeNull();
      expect(rng.calls).toBe(9);
    });
  });

  // With the v4 cap of 1, a live wall always causes a skip first. The no-overlap rule (still in
  // doc 2.4) is therefore tested on a spawner configured with a higher cap.
  describe('no overlap with existing walls (cap configured above 1)', () => {
    const multi = () => new WallSpawner(WALL.spawnInterval, WALL.spawnDistance, WALL.size, 4);

    it('retries when the candidate overlaps a wall', () => {
      const s = multi();
      const existing = [new StunWall({ x: 760, y: 400 })];
      const rng = scriptedRng([RIGHT, LEFT]);
      const w = s.spawn({ x: 640, y: 400 }, existing, ARENA, rng)!;
      expect(rng.calls).toBe(2);
      expect(w.position.x).toBeCloseTo(520, 9);
    });

    it('rejects a partial overlap too', () => {
      const s = multi();
      const existing = [new StunWall({ x: 780, y: 410 })]; // overlaps a wall at (760, 400)
      const rng = scriptedRng([RIGHT, UP]);
      const w = s.spawn({ x: 640, y: 400 }, existing, ARENA, rng)!;
      expect(rng.calls).toBe(2);
      expect(cs.rectRect(w.getBounds(), existing[0].getBounds())).toBe(false);
    });

    it('allows a wall that only shares an edge with another', () => {
      const s = multi();
      const existing = [new StunWall({ x: 792, y: 400 })]; // x 776..808, candidate x 744..776
      const w = s.spawn({ x: 640, y: 400 }, existing, ARENA, scriptedRng([RIGHT]));
      expect(w).not.toBeNull();
    });

    it('skips when every angle overlaps', () => {
      const s = multi();
      const existing = [new StunWall({ x: 760, y: 400 })];
      const rng = scriptedRng(Array(9).fill(RIGHT));
      expect(s.spawn({ x: 640, y: 400 }, existing, ARENA, rng)).toBeNull();
      expect(rng.calls).toBe(9);
    });
  });

  describe('one wall at a time (v4)', () => {
    it('skips while one live wall exists, before any rng call', () => {
      const s = new WallSpawner();
      const rng = scriptedRng([]); // throws if called
      expect(s.spawn({ x: 640, y: 400 }, [new StunWall({ x: 100, y: 100 })], ARENA, rng)).toBeNull();
      expect(rng.calls).toBe(0);
    });

    it('skips even when the live wall is far away and the candidate would fit', () => {
      const s = new WallSpawner();
      const rng = scriptedRng([RIGHT]);
      expect(s.spawn({ x: 640, y: 400 }, [new StunWall({ x: 1200, y: 750 })], ARENA, rng)).toBeNull();
      expect(rng.calls).toBe(0);
    });

    it('a wall with 1 ms left still blocks the spawn', () => {
      const s = new WallSpawner();
      const w = new StunWall({ x: 100, y: 100 });
      w.update(WALL.lifetime - 0.001);
      expect(w.isExpired()).toBe(false);
      const rng = scriptedRng([]);
      expect(s.spawn({ x: 640, y: 400 }, [w], ARENA, rng)).toBeNull();
      expect(rng.calls).toBe(0);
    });

    it('a spent wall that is still alive blocks the spawn (it stays until it expires, doc 2.4 v5)', () => {
      const s = new WallSpawner();
      const w = new StunWall({ x: 100, y: 100 });
      w.markSpent();
      const rng = scriptedRng([]);
      expect(s.spawn({ x: 640, y: 400 }, [w], ARENA, rng)).toBeNull();
      expect(rng.calls).toBe(0);
    });

    it('spawns when no wall exists', () => {
      const s = new WallSpawner();
      expect(s.spawn({ x: 640, y: 400 }, [], ARENA, () => RIGHT)).not.toBeNull();
    });

    it('an expired wall does not count (even if still in the list)', () => {
      const s = new WallSpawner();
      const w = new StunWall({ x: 100, y: 100 });
      w.update(WALL.lifetime);
      expect(w.isExpired()).toBe(true);
      const rng = scriptedRng([RIGHT]);
      expect(s.spawn({ x: 640, y: 400 }, [w], ARENA, rng)).not.toBeNull();
      expect(rng.calls).toBe(1);
    });

    it('the cap is configurable (not hard-coded): cap 4 spawns with 3, skips with 4', () => {
      const s = new WallSpawner(WALL.spawnInterval, WALL.spawnDistance, WALL.size, 4);
      const four = [
        new StunWall({ x: 100, y: 100 }), new StunWall({ x: 200, y: 100 }),
        new StunWall({ x: 300, y: 100 }), new StunWall({ x: 400, y: 100 }),
      ];
      expect(s.spawn({ x: 640, y: 400 }, four.slice(0, 3), ARENA, () => RIGHT)).not.toBeNull();
      const rng = scriptedRng([]);
      expect(s.spawn({ x: 640, y: 400 }, four, ARENA, rng)).toBeNull();
      expect(rng.calls).toBe(0);
    });
  });

  /**
   * Doc 3.5 step 4 at 60 fps with the player at the center. `lifetime` lets a test give the
   * spawned walls a different lifetime (same spot) to force a check while a wall is alive.
   */
  function simulate(s: WallSpawner, seconds: number, rng: () => number, lifetime: number = WALL.lifetime) {
    const dt = 1 / 60;
    let walls: StunWall[] = [];
    const spawns: number[] = [];
    const skippedAlive: number[] = [];
    const up: boolean[] = []; // a wall exists at the end of frame i (index i - 1)
    let maxSeen = 0;
    for (let i = 1; i <= Math.round(seconds * 60); i++) {
      const t = i * dt;
      if (s.update(dt)) {
        const liveBefore = walls.filter((w) => !w.isExpired()).length;
        const w = s.spawn({ x: 640, y: 400 }, walls, ARENA, rng);
        if (w) {
          walls.push(lifetime === WALL.lifetime ? w : new StunWall(w.position, w.w, lifetime));
          spawns.push(t);
        } else if (liveBefore > 0) {
          skippedAlive.push(t);
        }
      }
      for (const w of walls) w.update(dt);
      walls = walls.filter((w) => !w.isExpired());
      up.push(walls.length > 0);
      maxSeen = Math.max(maxSeen, walls.length);
      expect(walls.length).toBeLessThanOrEqual(1);
    }
    const upAt = (t: number) => up[Math.round(t * 60) - 1];
    return { spawns, skippedAlive, maxSeen, up, upAt };
  }

  describe('timeline (doc 2.4 v5): 4 s lifetime, 10 s check', () => {
    it('first wall at 10 s, up 10-14 s, no wall until 20 s, then 20-24 s, 30-34 s', () => {
      const r = simulate(new WallSpawner(), 31, () => RIGHT);
      expect(r.spawns).toHaveLength(3);
      r.spawns.forEach((t, k) => expect(t).toBeCloseTo(10 * (k + 1), 1));
      expect(r.upAt(9.9)).toBe(false); // nothing before the first check
      expect(r.upAt(10.1)).toBe(true);
      expect(r.upAt(13.9)).toBe(true); // up for 4 s
      expect(r.upAt(14.1)).toBe(false); // gone after 4 s
      expect(r.upAt(17.0)).toBe(false); // 6 s without a wall
      expect(r.upAt(19.9)).toBe(false);
      expect(r.upAt(20.1)).toBe(true); // new wall at the next check
      expect(r.upAt(23.9)).toBe(true);
      expect(r.upAt(24.1)).toBe(false);
      expect(r.upAt(29.9)).toBe(false);
      expect(r.upAt(30.1)).toBe(true);
      // Time with a wall up in 31 s: 4 + 4 + ~1 s.
      expect(r.up.filter(Boolean).length / 60).toBeCloseTo(9, 0);
      expect(r.maxSeen).toBe(1);
    });

    it('with the default values a check never finds a live wall (4 s < 10 s)', () => {
      const r = simulate(new WallSpawner(), 120, seededRng(9));
      expect(r.spawns).toHaveLength(12);
      expect(r.skippedAlive).toHaveLength(0);
      expect(r.maxSeen).toBe(1);
    });

    it('a check while a wall is alive is skipped; the next wall comes at the first check after expiry', () => {
      // Lifetime 25 s with the 10 s check: spawn at 10, skip 20 and 30 (alive until 35), spawn at 40.
      const r = simulate(new WallSpawner(), 61, seededRng(3), 25);
      expect(r.spawns.map((t) => Math.round(t))).toEqual([10, 40]);
      expect(r.skippedAlive.map((t) => Math.round(t))).toEqual([20, 30, 50, 60]);
      expect(r.maxSeen).toBe(1);
    });
  });

  describe('simulated run (doc 3.5 step 4) with a seeded rng', () => {
    it('keeps every rule over a long run with a moving player near edges and corners', () => {
      const rng = seededRng(12345);
      const s = new WallSpawner();
      let walls: StunWall[] = [];
      const dt = 1 / 60;
      const spots: Vec2[] = [
        { x: 14, y: 14 }, { x: ARENA.width - 14, y: 14 }, { x: 14, y: ARENA.height - 14 },
        { x: ARENA.width - 14, y: ARENA.height - 14 }, { x: 640, y: 400 }, { x: 14, y: 400 },
        { x: 640, y: ARENA.height - 14 },
      ];
      let spawned = 0;
      let checks = 0;
      let maxSeen = 0;
      for (let frame = 0; frame < 60 * 600; frame++) {
        const player = spots[Math.floor(frame / 300) % spots.length];
        if (s.update(dt)) {
          checks++;
          const w = s.spawn(player, walls, ARENA, rng);
          if (w) {
            spawned++;
            expect(walls.filter((o) => !o.isExpired())).toHaveLength(0);
            expect(dist(w.position, player)).toBeCloseTo(120, 9);
            expect(fullyInside(w)).toBe(true);
            walls.push(w);
          }
        }
        for (const w of walls) w.update(dt);
        walls = walls.filter((w) => !w.isExpired());
        maxSeen = Math.max(maxSeen, walls.length);
        expect(walls.length).toBeLessThanOrEqual(1);
      }
      expect(checks).toBe(60);
      expect(spawned).toBeGreaterThan(45);
      expect(maxSeen).toBe(1);
    });
  });
});
