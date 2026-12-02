import { Player } from '../src/core/Player';
import { StunWall } from '../src/core/StunWall';
import { WallSpawner } from '../src/core/WallSpawner';
import { CollisionSystem } from '../src/core/CollisionSystem';
import { resolveWallStun } from '../src/core/wallStun';
import { ARENA, PLAYER, STUN, WALL } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';
import { dist, seededRng } from './helpers';

const cs = new CollisionSystem();
const R = PLAYER.radius;
const DT = 1 / 60;

function touching(p: Player, wall: StunWall): boolean {
  return cs.circleRect({ kind: 'circle', x: p.position.x, y: p.position.y, r: R }, wall.getBounds());
}

/**
 * Doc 3.5 steps 2-3 with the same code GameScene runs: `player.update`, then `resolveWallStun`
 * (player vs walls that are not spent -> applyStun -> markSpent).
 */
function frame(p: Player, walls: StunWall[], dt = DT): boolean {
  p.update(dt);
  const before = { ...p.position };
  const hit = resolveWallStun(p, walls, cs);
  expect(p.position).toEqual(before); // V6: the stun never moves the player
  return hit !== null;
}

function runFrames(p: Player, walls: StunWall[], seconds: number, dt = DT): number {
  let stuns = 0;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) if (frame(p, walls, dt)) stuns++;
  return stuns;
}

/** Walks frames until the player is stunned (or `limit` seconds pass). */
function walkUntilStunned(p: Player, walls: StunWall[], limit = 2): number {
  let t = 0;
  while (!p.isStunned() && t < limit) { frame(p, walls); t += DT; }
  return t;
}

function inArena(p: Vec2): boolean {
  return p.x >= R && p.x <= ARENA.width - R && p.y >= R && p.y <= ARENA.height - R;
}

describe('Player stun (doc 2.3, 2.4 v5, V6: frozen in place, once per wall)', () => {
  it('starts not stunned and not immune', () => {
    const p = new Player();
    expect(p.isStunned()).toBe(false);
    expect(p.isImmune()).toBe(false);
    expect(p.canBeStunned()).toBe(true);
  });

  it('applyStun: stops, loses the target, is stunned, position unchanged', () => {
    const wall = new StunWall({ x: 700, y: 400 }); // x 684..716
    const p = new Player({ x: 670, y: 400 }); // touching the left face
    p.setTarget({ x: 900, y: 400 });
    expect(p.applyStun(wall)).toBe(true);
    expect(p.isStunned()).toBe(true);
    expect(p.getTarget()).toBeNull();
    expect(p.position).toEqual({ x: 670, y: 400 });
    expect(STUN.duration).toBe(1.0);
  });

  it('position unchanged on every face, corner, and when overlapping or inside the wall', () => {
    const cases: Vec2[] = [
      { x: 670, y: 400 }, { x: 730, y: 400 }, { x: 700, y: 370 }, { x: 700, y: 430 }, // faces
      { x: 676, y: 376 }, // near the top-left corner
      { x: 680, y: 400 }, // overlapping
      { x: 700, y: 400 }, // center inside the wall
    ];
    for (const pos of cases) {
      const wall = new StunWall({ x: 700, y: 400 });
      const p = new Player(pos);
      expect(touching(p, wall)).toBe(true);
      expect(p.applyStun(wall)).toBe(true);
      expect(p.position).toEqual(pos);
    }
  });

  it('cannot move for the 1.0 s stun even with move input every frame (doc 2.1)', () => {
    const wall = new StunWall({ x: 700, y: 400 });
    const p = new Player({ x: 670, y: 400 });
    p.applyStun(wall);
    const at = { ...p.position };
    let t = 0;
    while (t < 0.95) {
      p.setTarget({ x: 100, y: 100 });
      expect(p.getTarget()).toBeNull();
      p.update(DT);
      t += DT;
      expect(p.isStunned()).toBe(true);
      expect(p.position).toEqual(at);
    }
    for (let i = 0; i < 6; i++) p.update(DT); // ~1.05 s
    expect(p.isStunned()).toBe(false);
    expect(p.isImmune()).toBe(true);
    p.setTarget({ x: 100, y: 400 });
    expect(p.getTarget()).toEqual({ x: 100, y: 400 });
    p.update(DT);
    expect(p.position.x).toBeLessThan(at.x); // moves again
  });

  it('uses the wall stunDuration', () => {
    const wall = new StunWall({ x: 700, y: 400 }, 32, 8, 0.5);
    const p = new Player({ x: 670, y: 400 });
    p.applyStun(wall);
    p.update(0.49);
    expect(p.isStunned()).toBe(true);
    p.update(0.02);
    expect(p.isStunned()).toBe(false);
  });

  it('refuses a second stun while stunned and while immune (position unchanged)', () => {
    const wall = new StunWall({ x: 700, y: 400 });
    const p = new Player({ x: 670, y: 400 });
    expect(p.applyStun(wall)).toBe(true);
    const at = { ...p.position };
    expect(p.applyStun(wall)).toBe(false);
    expect(p.position).toEqual(at);
    p.update(1.0);
    expect(p.isImmune()).toBe(true);
    expect(p.applyStun(wall)).toBe(false);
    expect(p.isStunned()).toBe(false);
    expect(p.position).toEqual(at);
  });

  describe('frame loop (doc 3.5 steps 2-3, v5)', () => {
    it('walking into a wall: stunned on first contact, frozen where it touched, stopped', () => {
      const wall = new StunWall({ x: 700, y: 400 }); // left face at 684
      const p = new Player({ x: 640, y: 400 });
      p.setTarget({ x: 900, y: 400 });
      walkUntilStunned(p, [wall]);
      expect(p.isStunned()).toBe(true);
      expect(p.getTarget()).toBeNull();
      // Contact at x >= 670, within one frame step of first contact; no push back out.
      expect(p.position.x).toBeGreaterThanOrEqual(670);
      expect(p.position.x).toBeLessThan(670 + PLAYER.speed * DT);
      expect(touching(p, wall)).toBe(true); // may still overlap the wall
      const at = { ...p.position };
      runFrames(p, [wall], 0.95);
      expect(p.position).toEqual(at);
    });

    it('walks off an overlapping wall during immunity without a second stun', () => {
      const wall = new StunWall({ x: 700, y: 400 });
      const p = new Player({ x: 640, y: 400 });
      p.setTarget({ x: 900, y: 400 });
      walkUntilStunned(p, [wall]);
      expect(touching(p, wall)).toBe(true);
      runFrames(p, [wall], 1.0 + 2 * DT);
      expect(p.isStunned()).toBe(false);
      expect(p.isImmune()).toBe(true);
      expect(touching(p, wall)).toBe(true); // still overlapping when the stun ends
      p.setTarget({ x: 600, y: 400 });
      expect(runFrames(p, [wall], 0.5)).toBe(0);
      expect(touching(p, wall)).toBe(false);
      expect(dist(p.position, { x: 600, y: 400 })).toBeLessThanOrEqual(PLAYER.stopDistance);
    });

    it('walking into a wall marks it spent', () => {
      const wall = new StunWall({ x: 700, y: 400 });
      const p = new Player({ x: 640, y: 400 });
      p.setTarget({ x: 900, y: 400 });
      expect(wall.spent).toBe(false);
      walkUntilStunned(p, [wall]);
      expect(p.isStunned()).toBe(true);
      expect(wall.spent).toBe(true);
    });

    it('immune player passes over the wall; after immunity the spent wall never stuns again (walk back over it)', () => {
      const wall = new StunWall({ x: 700, y: 400 }, 32, 1000);
      const p = new Player({ x: 640, y: 400 });
      p.setTarget({ x: 900, y: 400 });
      walkUntilStunned(p, [wall]);
      runFrames(p, [wall], 1.0 + 2 * DT);
      expect(p.isImmune()).toBe(true);
      // Cross the wall: 32 px + 2r = 60 px of contact at 320 px/s takes ~0.2 s < 1.5 s.
      p.setTarget({ x: 800, y: 400 });
      expect(runFrames(p, [wall], 0.6)).toBe(0);
      expect(dist(p.position, { x: 800, y: 400 })).toBeLessThanOrEqual(PLAYER.stopDistance);
      // Wait out the immunity, then walk back over the spent wall: no stun, it reaches the far side.
      runFrames(p, [wall], 1.0);
      expect(p.canBeStunned()).toBe(true);
      p.setTarget({ x: 600, y: 400 });
      expect(runFrames(p, [wall], 1.0)).toBe(0);
      expect(p.isStunned()).toBe(false);
      expect(dist(p.position, { x: 600, y: 400 })).toBeLessThanOrEqual(PLAYER.stopDistance);
    });

    it('once per wall: standing on a wall for its whole 4 s life gives exactly one stun', () => {
      const wall = new StunWall({ x: 700, y: 400 }); // default 4.0 s lifetime
      const p = new Player({ x: 700, y: 400 }); // center inside the wall, never walks off
      let walls = [wall];
      let stuns = 0;
      let t = 0;
      let checkedAfterImmunity = 0;
      while (walls.length > 0) {
        if (frame(p, walls)) stuns++;
        for (const w of walls) w.update(DT); // doc 3.5 step 4
        walls = walls.filter((w) => !w.isExpired());
        t += DT;
        expect(p.position).toEqual({ x: 700, y: 400 });
        // After stun (1.0 s) + immunity (1.5 s) the player is stunnable and on the wall, yet not stunned.
        if (t > 2.6 && walls.length > 0) {
          expect(p.canBeStunned()).toBe(true);
          expect(touching(p, wall)).toBe(true);
          checkedAfterImmunity++;
        }
      }
      expect(stuns).toBe(1);
      expect(wall.spent).toBe(true);
      expect(t).toBeCloseTo(WALL.lifetime, 1);
      expect(checkedAfterImmunity).toBeGreaterThan(60); // > 1 s of exposed frames on the spent wall
    });

    it('once per wall: a spent wall never stuns again over a long life, even with re-targeting into it', () => {
      const wall = new StunWall({ x: 700, y: 400 }, 32, 1000);
      const p = new Player({ x: 640, y: 400 });
      let stuns = 0;
      for (let i = 0; i < Math.round(20 / DT); i++) {
        p.setTarget({ x: 700, y: 400 });
        if (frame(p, [wall])) stuns++;
      }
      expect(stuns).toBe(1);
      expect(wall.spent).toBe(true);
      expect(dist(p.position, { x: 700, y: 400 })).toBeLessThanOrEqual(PLAYER.stopDistance); // standing on it
    });

    it('a fresh wall can still stun after the old one is spent', () => {
      const old = new StunWall({ x: 700, y: 400 }, 32, 1000);
      const p = new Player({ x: 700, y: 400 });
      expect(frame(p, [old])).toBe(true);
      runFrames(p, [old], 2.6); // stun + immunity over, still on the spent wall
      expect(p.canBeStunned()).toBe(true);
      expect(runFrames(p, [old], 0.5)).toBe(0);
      const fresh = new StunWall({ x: 690, y: 400 }); // also overlapping the player
      expect(frame(p, [old, fresh])).toBe(true);
      expect(p.isStunned()).toBe(true);
      expect(fresh.spent).toBe(true);
      expect(p.position).toEqual({ x: 700, y: 400 });
    });

    it('no stun-lock (F4): a wall touched while stunned or immune is not spent and stuns only after immunity', () => {
      const first = new StunWall({ x: 700, y: 400 }, 32, 1000);
      const second = new StunWall({ x: 700, y: 410 }, 32, 1000);
      const p = new Player({ x: 700, y: 400 });
      expect(frame(p, [first])).toBe(true);
      let t = DT;
      let stunAt = -1;
      while (t < 5) {
        if (frame(p, [first, second])) stunAt = t + DT;
        t += DT;
        if (stunAt < 0) expect(second.spent).toBe(false);
      }
      expect(second.spent).toBe(true);
      // 1.0 s stun + 1.5 s immunity measured from the first stun at t = DT.
      expect(stunAt - DT).toBeGreaterThanOrEqual(2.5 - 1e-6);
      expect(stunAt - DT).toBeLessThan(2.5 + 2 * DT);
    });

    it('no stun-lock (F4): a fresh wall under the player every frame still gives 1.5 s free between stuns', () => {
      const p = new Player({ x: 700, y: 400 });
      const stunStarts: number[] = [];
      const stunEnds: number[] = [];
      let wasStunned = false;
      for (let i = 0; i < Math.round(10 / DT); i++) {
        frame(p, [new StunWall({ x: 700, y: 400 })]); // never spent before this frame
        const t = (i + 1) * DT;
        if (p.isStunned() && !wasStunned) stunStarts.push(t);
        if (!p.isStunned() && wasStunned) stunEnds.push(t);
        wasStunned = p.isStunned();
        expect(p.position).toEqual({ x: 700, y: 400 });
      }
      expect(stunStarts.length).toBeGreaterThanOrEqual(3);
      for (let k = 0; k < stunEnds.length; k++) {
        expect(stunEnds[k] - stunStarts[k]).toBeCloseTo(1.0, 1);
        if (stunStarts[k + 1] !== undefined) {
          expect(stunStarts[k + 1] - stunEnds[k]).toBeGreaterThanOrEqual(1.5 - 1e-9);
        }
      }
    });

    it('no stun-lock (F4): re-targeting into fresh walls every frame is still free 1.5 s after each stun', () => {
      const p = new Player({ x: 640, y: 400 });
      let lastEnd = -Infinity;
      let wasStunned = false;
      let stuns = 0;
      for (let i = 1; i <= Math.round(10 / DT); i++) {
        p.setTarget({ x: 700, y: 400 });
        const t = i * DT;
        if (frame(p, [new StunWall({ x: 700, y: 400 })])) {
          stuns++;
          expect(t - lastEnd).toBeGreaterThanOrEqual(1.5 - 1e-9);
        }
        if (!p.isStunned() && wasStunned) lastEnd = t;
        wasStunned = p.isStunned();
      }
      expect(stuns).toBeGreaterThanOrEqual(3);
    });
  });

  describe('V11: stays inside the arena (F6)', () => {
    it('a stun at the edges and corners leaves the player where it was, inside the arena', () => {
      const cases: Array<[Vec2, Vec2]> = [
        [{ x: R, y: 400 }, { x: R + 20, y: 400 }],
        [{ x: R, y: R }, { x: R + 20, y: R + 20 }],
        [{ x: ARENA.width - R, y: R }, { x: ARENA.width - R - 20, y: R + 20 }],
        [{ x: R, y: ARENA.height - R }, { x: R + 20, y: ARENA.height - R - 20 }],
        [{ x: ARENA.width - R, y: ARENA.height - R }, { x: ARENA.width - R - 20, y: ARENA.height - R - 20 }],
      ];
      for (const [pos, wallCenter] of cases) {
        const p = new Player(pos);
        expect(p.applyStun(new StunWall(wallCenter))).toBe(true);
        expect(p.position).toEqual(pos);
        expect(inArena(p.position)).toBe(true);
        runFrames(p, [new StunWall(wallCenter)], 2.6);
        expect(inArena(p.position)).toBe(true);
      }
    });

    it('fuzz: random play with real v5 spawning, random targets and stuns never leaves the arena; each wall stuns at most once', () => {
      const rng = seededRng(777);
      const spawner = new WallSpawner();
      const p = new Player();
      let walls: StunWall[] = [];
      let stuns = 0;
      const stunsByWall = new Map<number, number>();
      for (let i = 0; i < 60 * 600; i++) {
        if (i % 20 === 0) {
          // Bias targets toward the edges and outside the arena.
          p.setTarget({ x: rng() * (ARENA.width + 200) - 100, y: rng() * (ARENA.height + 200) - 100 });
        }
        p.update(DT);
        const hit = resolveWallStun(p, walls, cs);
        if (hit) {
          stuns++;
          stunsByWall.set(hit.id, (stunsByWall.get(hit.id) ?? 0) + 1);
          expect(hit.spent).toBe(true);
        }
        if (spawner.update(DT)) {
          const w = spawner.spawn(p.position, walls, ARENA, rng);
          if (w) walls.push(w);
        }
        for (const w of walls) w.update(DT);
        walls = walls.filter((w) => !w.isExpired());
        expect(inArena(p.position)).toBe(true);
        expect(walls.length).toBeLessThanOrEqual(WALL.max);
      }
      expect(stuns).toBeGreaterThan(0);
      for (const n of stunsByWall.values()) expect(n).toBe(1);
    });
  });

  describe('V7: walls are removed 4 s after spawning (doc 3.5 step 4, v5)', () => {
    it('a spawned wall is gone from the list after 4 s; none until the next 10 s check', () => {
      const spawner = new WallSpawner();
      let walls: StunWall[] = [];
      const p = new Player();
      const spawnTimes = new Map<number, number>();
      const rng = seededRng(42);
      for (let i = 1; i <= 60 * 60; i++) {
        const t = i * DT;
        frame(p, walls);
        if (spawner.update(DT)) {
          const w = spawner.spawn(p.position, walls, ARENA, rng);
          if (w) { walls.push(w); spawnTimes.set(w.id, t); }
        }
        for (const w of walls) w.update(DT);
        walls = walls.filter((w) => !w.isExpired());
        for (const w of walls) expect(t - spawnTimes.get(w.id)!).toBeLessThan(WALL.lifetime + 1e-6);
        // Nothing alive between 4 s after a spawn and the next 10 s check (e.g. 14-20 s).
        const sinceCheck = t % 10;
        if (t > 10 && sinceCheck > 4.05 && sinceCheck < 9.95) expect(walls).toHaveLength(0);
      }
      expect(spawnTimes.size).toBe(6); // checks at 10, 20, ..., 60 s, player at the center
      // At t = 60 s only the wall spawned at 60 s can remain.
      for (const w of walls) expect(spawnTimes.get(w.id)!).toBeGreaterThan(56 - 1e-6);
    });
  });
});
