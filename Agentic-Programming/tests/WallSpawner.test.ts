import { WallSpawner } from '../src/core/WallSpawner';
import { StunWall } from '../src/core/StunWall';
import { ARENA, PLAYER, WALL } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';

describe('WallSpawner (doc 2.4 v7, V13)', () => {
  it('uses the doc values: 10.0 s check, max 1, 4.0 s lifetime', () => {
    const s = new WallSpawner();
    expect(s.interval).toBe(10.0);
    expect(s.maxWalls).toBe(1);
    expect(WALL.lifetime).toBe(4.0);
  });

  it('spawn takes (playerPos, walls) only: no arena, no rng (doc 3.3 UML v7)', () => {
    expect(new WallSpawner().spawn.length).toBe(2);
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

  describe('spawn position (v7): a ring centered on the player', () => {
    it('returns a StunWall centered exactly on the player: radius 150, band 8, 4 s, not spent, arming', () => {
      const w = new WallSpawner().spawn({ x: 640, y: 400 }, [])!;
      expect(w).toBeInstanceOf(StunWall);
      expect(w.position).toEqual({ x: 640, y: 400 });
      expect(w.getBounds()).toEqual({ kind: 'ring', x: 640, y: 400, r: 150, thickness: 8 });
      expect(w.remaining).toBe(4);
      expect(w.spent).toBe(false);
      expect(w.isArmed()).toBe(false); // 0.3 s warning starts at spawn (doc 2.4 v7)
      expect(w.armTime).toBe(WALL.armTime);
    });

    it('is centered on the player wherever the player is', () => {
      const spots: Vec2[] = [{ x: 100, y: 700 }, { x: 333.5, y: 12.25 }, { x: 1266, y: 786 }];
      for (const p of spots) expect(new WallSpawner().spawn(p, [])!.position).toEqual(p);
    });

    it('copies the position: the ring stays where it spawned when the player moves', () => {
      const p = { x: 640, y: 400 };
      const w = new WallSpawner().spawn(p, [])!;
      p.x = 900;
      p.y = 100;
      expect(w.position).toEqual({ x: 640, y: 400 });
    });

    it('is deterministic: the same input gives the same ring', () => {
      const a = new WallSpawner().spawn({ x: 321, y: 123 }, [])!;
      const b = new WallSpawner().spawn({ x: 321, y: 123 }, [])!;
      expect(a.getBounds()).toEqual(b.getBounds());
    });
  });

  describe('arena edge (v7): the ring may extend past the edge, it is not moved or skipped', () => {
    it('spawns at the corners and edges, centered on the player, sticking out of the arena', () => {
      const R = PLAYER.radius;
      const edgeSpots: Vec2[] = [
        { x: R, y: R }, { x: ARENA.width - R, y: R }, { x: R, y: ARENA.height - R },
        { x: ARENA.width - R, y: ARENA.height - R }, { x: R, y: 400 }, { x: 640, y: ARENA.height - R },
      ];
      for (const p of edgeSpots) {
        const w = new WallSpawner().spawn(p, [])!;
        expect(w).not.toBeNull();
        expect(w.position).toEqual(p);
        const b = w.getBounds();
        const outer = b.r + b.thickness / 2;
        const sticksOut = b.x - outer < 0 || b.y - outer < 0 || b.x + outer > ARENA.width || b.y + outer > ARENA.height;
        expect(sticksOut).toBe(true);
      }
    });
  });

  describe('one wall at a time (v4)', () => {
    it('skips while one live wall exists', () => {
      expect(new WallSpawner().spawn({ x: 640, y: 400 }, [new StunWall({ x: 100, y: 100 })])).toBeNull();
    });

    it('a wall with 1 ms left still blocks the spawn', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.update(WALL.lifetime - 0.001);
      expect(w.isExpired()).toBe(false);
      expect(new WallSpawner().spawn({ x: 640, y: 400 }, [w])).toBeNull();
    });

    it('a spent wall that is still alive blocks the spawn (it stays until it expires, doc 2.4 v5)', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.markSpent();
      expect(new WallSpawner().spawn({ x: 640, y: 400 }, [w])).toBeNull();
    });

    it('spawns when no wall exists', () => {
      expect(new WallSpawner().spawn({ x: 640, y: 400 }, [])).not.toBeNull();
    });

    it('an expired wall does not count (even if still in the list)', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.update(WALL.lifetime);
      expect(w.isExpired()).toBe(true);
      expect(new WallSpawner().spawn({ x: 640, y: 400 }, [w])).not.toBeNull();
    });

    it('does not modify the walls list', () => {
      const walls: StunWall[] = [];
      new WallSpawner().spawn({ x: 640, y: 400 }, walls);
      expect(walls).toHaveLength(0);
    });

    it('the cap is configurable (not hard-coded): cap 4 spawns with 3, skips with 4', () => {
      const s = new WallSpawner(WALL.spawnInterval, 4);
      const four = [
        new StunWall({ x: 100, y: 100 }), new StunWall({ x: 200, y: 100 }),
        new StunWall({ x: 300, y: 100 }), new StunWall({ x: 400, y: 100 }),
      ];
      expect(s.spawn({ x: 640, y: 400 }, four.slice(0, 3))).not.toBeNull();
      expect(s.spawn({ x: 640, y: 400 }, four)).toBeNull();
    });
  });

  /**
   * Doc 3.5 step 4 at 60 fps with the player at the center. `lifetime` lets a test give the
   * spawned walls a different lifetime (same spot) to force a check while a wall is alive.
   */
  function simulate(s: WallSpawner, seconds: number, lifetime: number = WALL.lifetime) {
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
        const w = s.spawn({ x: 640, y: 400 }, walls);
        if (w) {
          walls.push(lifetime === WALL.lifetime ? w : new StunWall(w.position, w.radius, w.thickness, lifetime));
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
      const r = simulate(new WallSpawner(), 31);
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
      const r = simulate(new WallSpawner(), 120);
      expect(r.spawns).toHaveLength(12);
      expect(r.skippedAlive).toHaveLength(0);
      expect(r.maxSeen).toBe(1);
    });

    it('a check while a wall is alive is skipped; the next wall comes at the first check after expiry', () => {
      // Lifetime 25 s with the 10 s check: spawn at 10, skip 20 and 30 (alive until 35), spawn at 40.
      const r = simulate(new WallSpawner(), 61, 25);
      expect(r.spawns.map((t) => Math.round(t))).toEqual([10, 40]);
      expect(r.skippedAlive.map((t) => Math.round(t))).toEqual([20, 30, 50, 60]);
      expect(r.maxSeen).toBe(1);
    });
  });

  describe('simulated run (doc 3.5 step 4) with a moving player near edges and corners', () => {
    it('every spawned ring is centered on the player at spawn time; never more than one', () => {
      const s = new WallSpawner();
      let walls: StunWall[] = [];
      const dt = 1 / 60;
      const R = PLAYER.radius;
      const spots: Vec2[] = [
        { x: R, y: R }, { x: ARENA.width - R, y: R }, { x: R, y: ARENA.height - R },
        { x: ARENA.width - R, y: ARENA.height - R }, { x: 640, y: 400 }, { x: R, y: 400 },
        { x: 640, y: ARENA.height - R },
      ];
      let spawned = 0;
      let checks = 0;
      let maxSeen = 0;
      for (let frame = 0; frame < 60 * 600; frame++) {
        const player = spots[Math.floor(frame / 300) % spots.length];
        if (s.update(dt)) {
          checks++;
          const w = s.spawn(player, walls);
          if (w) {
            spawned++;
            expect(walls.filter((o) => !o.isExpired())).toHaveLength(0);
            expect(w.position).toEqual(player);
            walls.push(w);
          }
        }
        for (const w of walls) w.update(dt);
        walls = walls.filter((w) => !w.isExpired());
        maxSeen = Math.max(maxSeen, walls.length);
        expect(walls.length).toBeLessThanOrEqual(1);
      }
      expect(checks).toBe(60);
      expect(spawned).toBe(60); // no arena-fit skips any more; 4 s < 10 s so never blocked
      expect(maxSeen).toBe(1);
    });
  });
});
