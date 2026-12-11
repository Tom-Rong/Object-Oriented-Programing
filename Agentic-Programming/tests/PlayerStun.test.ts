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

// Default ring at C: r 150, band 8 (146..154). The player (r 14) touches it when its center is
// 132..168 px from C (doc 2.4 v7). Inside 132 px is open floor.
const C: Vec2 = { x: 640, y: 400 };
const INNER_TOUCH = 132;
const OUTER_TOUCH = 168;

/** A fresh ring, still in its 0.3 s arming warning. */
const freshRing = (c: Vec2 = C, lifetime?: number, stunDuration?: number) =>
  new StunWall(c, undefined, undefined, lifetime, stunDuration);

/** A ring whose warning is over (armed), so contact stuns right away. */
const ring = (c: Vec2 = C, lifetime?: number, stunDuration?: number) => {
  const w = freshRing(c, lifetime, stunDuration);
  w.update(WALL.armTime);
  return w;
};

function touching(p: Player, wall: StunWall): boolean {
  return cs.circleRing({ kind: 'circle', x: p.position.x, y: p.position.y, r: R }, wall.getBounds());
}

/**
 * Doc 3.5 steps 2-3 with the same code GameScene runs: `player.update`, then `resolveWallStun`
 * (player vs walls that are armed and not spent -> applyStun -> markSpent).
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

describe('Player stun (doc 2.3, 2.4 v7 ring, V6: frozen in place, once per wall)', () => {
  it('starts not stunned and not immune', () => {
    const p = new Player();
    expect(p.isStunned()).toBe(false);
    expect(p.isImmune()).toBe(false);
    expect(p.canBeStunned()).toBe(true);
  });

  it('applyStun: stops, loses the target, is stunned, position unchanged', () => {
    const wall = ring();
    const p = new Player({ x: C.x + INNER_TOUCH, y: C.y }); // touching the band from inside
    p.setTarget({ x: 900, y: 400 });
    expect(p.applyStun(wall)).toBe(true);
    expect(p.isStunned()).toBe(true);
    expect(p.getTarget()).toBeNull();
    expect(p.position).toEqual({ x: 772, y: 400 });
    expect(STUN.duration).toBe(1.0);
  });

  it('position unchanged when touching from inside, from outside, on the band, and diagonally', () => {
    const cases: Vec2[] = [
      { x: 772, y: 400 }, { x: 508, y: 400 }, { x: 640, y: 268 }, { x: 640, y: 532 }, // inside, 4 sides
      { x: 808, y: 400 }, { x: 640, y: 232 }, // outside
      { x: 790, y: 400 }, { x: 640, y: 550 }, // center on the band middle
      { x: 721, y: 508 }, // 135 px diagonal (81, 108)
    ];
    for (const pos of cases) {
      const wall = ring();
      const p = new Player(pos);
      expect(touching(p, wall)).toBe(true);
      expect(p.applyStun(wall)).toBe(true);
      expect(p.position).toEqual(pos);
    }
  });

  it('cannot move for the 1.0 s stun even with move input every frame (doc 2.1)', () => {
    const p = new Player({ x: 772, y: 400 });
    p.applyStun(ring());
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
    const p = new Player({ x: 772, y: 400 });
    p.applyStun(ring(C, 8, 0.5));
    p.update(0.49);
    expect(p.isStunned()).toBe(true);
    p.update(0.02);
    expect(p.isStunned()).toBe(false);
  });

  it('refuses a second stun while stunned and while immune (position unchanged)', () => {
    const wall = ring();
    const p = new Player({ x: 772, y: 400 });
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

  describe('frame loop (doc 3.5 steps 2-3)', () => {
    it('the open inside never stuns: moving around within 132 px of the center for 4 s', () => {
      const wall = ring();
      const p = new Player({ ...C });
      const targets: Vec2[] = [
        { x: 770, y: 400 }, { x: 640, y: 270 }, { x: 550, y: 490 }, { x: 510, y: 400 }, { x: 640, y: 530 },
      ];
      let stuns = 0;
      for (let i = 0; i < Math.round(4 / DT); i++) {
        if (i % 30 === 0) p.setTarget(targets[(i / 30) % targets.length]);
        if (frame(p, [wall])) stuns++;
        expect(dist(p.position, C)).toBeLessThan(INNER_TOUCH);
      }
      expect(stuns).toBe(0);
      expect(wall.spent).toBe(false);
    });

    it('walking out of the cage: stunned on first contact with the band, frozen where it touched', () => {
      const wall = ring();
      const p = new Player({ ...C });
      p.setTarget({ x: 900, y: 400 });
      walkUntilStunned(p, [wall]);
      expect(p.isStunned()).toBe(true);
      expect(p.getTarget()).toBeNull();
      // Contact at x >= 772, within one frame step of first contact; no push back.
      expect(p.position.x).toBeGreaterThanOrEqual(C.x + INNER_TOUCH);
      expect(p.position.x).toBeLessThan(C.x + INNER_TOUCH + PLAYER.speed * DT);
      expect(touching(p, wall)).toBe(true);
      const at = { ...p.position };
      runFrames(p, [wall], 0.95);
      expect(p.position).toEqual(at);
    });

    it('walking into the ring from outside also stuns on first contact', () => {
      const wall = ring();
      const p = new Player({ x: 900, y: 400 });
      p.setTarget({ ...C });
      walkUntilStunned(p, [wall]);
      expect(p.isStunned()).toBe(true);
      expect(p.position.x).toBeLessThanOrEqual(C.x + OUTER_TOUCH);
      expect(p.position.x).toBeGreaterThan(C.x + OUTER_TOUCH - PLAYER.speed * DT);
      expect(wall.spent).toBe(true);
    });

    it('walks across the band during immunity without a second stun', () => {
      const wall = ring();
      const p = new Player({ ...C });
      p.setTarget({ x: 900, y: 400 });
      walkUntilStunned(p, [wall]);
      runFrames(p, [wall], 1.0 + 2 * DT);
      expect(p.isStunned()).toBe(false);
      expect(p.isImmune()).toBe(true);
      expect(touching(p, wall)).toBe(true); // still on the band when the stun ends
      // Crossing the 36 px touch zone at 320 px/s takes ~0.11 s < 1.5 s immunity.
      p.setTarget({ x: 900, y: 400 });
      expect(runFrames(p, [wall], 1.0)).toBe(0);
      expect(touching(p, wall)).toBe(false);
      expect(dist(p.position, { x: 900, y: 400 })).toBeLessThanOrEqual(PLAYER.stopDistance);
    });

    it('walking into the band marks the ring spent', () => {
      const wall = ring();
      const p = new Player({ ...C });
      p.setTarget({ x: 640, y: 100 });
      expect(wall.spent).toBe(false);
      walkUntilStunned(p, [wall]);
      expect(p.isStunned()).toBe(true);
      expect(wall.spent).toBe(true);
    });

    it('after immunity the spent ring never stuns again (walk back across it)', () => {
      const wall = ring(C, 1000);
      const p = new Player({ ...C });
      p.setTarget({ x: 900, y: 400 });
      walkUntilStunned(p, [wall]);
      runFrames(p, [wall], 1.0 + 2 * DT);
      p.setTarget({ x: 900, y: 400 });
      expect(runFrames(p, [wall], 1.0)).toBe(0);
      runFrames(p, [wall], 0.6); // wait out the rest of the 1.5 s immunity
      expect(p.canBeStunned()).toBe(true);
      // Walk back into the cage across the spent band: no stun.
      p.setTarget({ ...C });
      expect(runFrames(p, [wall], 1.5)).toBe(0);
      expect(p.isStunned()).toBe(false);
      expect(dist(p.position, C)).toBeLessThanOrEqual(PLAYER.stopDistance);
    });

    it('once per wall: standing on the band for the ring\'s whole 4 s life (warning included) gives exactly one stun', () => {
      const wall = freshRing(); // default 4.0 s lifetime, starts arming
      const at = { x: 790, y: 400 };
      const p = new Player(at);
      let walls = [wall];
      let stuns = 0;
      let stunTime = -1;
      let t = 0;
      let checkedAfterImmunity = 0;
      while (walls.length > 0) {
        if (frame(p, walls)) { stuns++; stunTime = t; }
        for (const w of walls) w.update(DT); // doc 3.5 step 4
        walls = walls.filter((w) => !w.isExpired());
        t += DT;
        expect(p.position).toEqual(at);
        // Stun at ~0.3 s, + 1.0 s stun + 1.5 s immunity: stunnable and on the band from ~2.8 s.
        if (t > 2.9 && walls.length > 0) {
          expect(p.canBeStunned()).toBe(true);
          expect(touching(p, wall)).toBe(true);
          checkedAfterImmunity++;
        }
      }
      expect(stuns).toBe(1);
      expect(stunTime).toBeGreaterThanOrEqual(WALL.armTime - 1e-9); // never during the warning
      expect(stunTime).toBeLessThan(WALL.armTime + 2 * DT);
      expect(wall.spent).toBe(true);
      expect(t).toBeCloseTo(WALL.lifetime, 1);
      expect(checkedAfterImmunity).toBeGreaterThan(60);
    });

    it('once per wall: a spent ring never stuns again over a long life, even with re-targeting onto the band', () => {
      const wall = ring(C, 1000);
      const p = new Player({ ...C });
      let stuns = 0;
      for (let i = 0; i < Math.round(20 / DT); i++) {
        p.setTarget({ x: 790, y: 400 });
        if (frame(p, [wall])) stuns++;
      }
      expect(stuns).toBe(1);
      expect(wall.spent).toBe(true);
      expect(dist(p.position, { x: 790, y: 400 })).toBeLessThanOrEqual(PLAYER.stopDistance); // standing on it
    });

    it('a fresh ring can still stun after the old one is spent', () => {
      const old = ring(C, 1000);
      const p = new Player({ x: 790, y: 400 });
      expect(frame(p, [old])).toBe(true);
      runFrames(p, [old], 2.6);
      expect(p.canBeStunned()).toBe(true);
      expect(runFrames(p, [old], 0.5)).toBe(0);
      const fresh = ring({ x: 650, y: 400 }); // player 140 px away: on its band
      expect(frame(p, [old, fresh])).toBe(true);
      expect(p.isStunned()).toBe(true);
      expect(fresh.spent).toBe(true);
      expect(p.position).toEqual({ x: 790, y: 400 });
    });

    it('no stun-lock (F4): a ring touched while stunned or immune is not spent and stuns only after immunity', () => {
      const first = ring(C, 1000);
      const second = ring({ x: 650, y: 400 }, 1000);
      const p = new Player({ x: 790, y: 400 });
      expect(frame(p, [first])).toBe(true);
      let t = DT;
      let stunAt = -1;
      while (t < 5) {
        if (frame(p, [first, second])) stunAt = t + DT;
        t += DT;
        if (stunAt < 0) expect(second.spent).toBe(false);
      }
      expect(second.spent).toBe(true);
      expect(stunAt - DT).toBeGreaterThanOrEqual(2.5 - 1e-6);
      expect(stunAt - DT).toBeLessThan(2.5 + 2 * DT);
    });

    it('no stun-lock (F4): a fresh armed ring touching the player every frame still gives 1.5 s free between stuns', () => {
      const at = { x: 790, y: 400 };
      const p = new Player(at);
      const stunStarts: number[] = [];
      const stunEnds: number[] = [];
      let wasStunned = false;
      for (let i = 0; i < Math.round(10 / DT); i++) {
        frame(p, [ring()]); // never spent before this frame
        const t = (i + 1) * DT;
        if (p.isStunned() && !wasStunned) stunStarts.push(t);
        if (!p.isStunned() && wasStunned) stunEnds.push(t);
        wasStunned = p.isStunned();
        expect(p.position).toEqual(at);
      }
      expect(stunStarts.length).toBeGreaterThanOrEqual(3);
      for (let k = 0; k < stunEnds.length; k++) {
        expect(stunEnds[k] - stunStarts[k]).toBeCloseTo(1.0, 1);
        if (stunStarts[k + 1] !== undefined) {
          expect(stunStarts[k + 1] - stunEnds[k]).toBeGreaterThanOrEqual(1.5 - 1e-9);
        }
      }
    });

    it('no stun-lock (F4): re-targeting onto fresh armed rings every frame is still free 1.5 s after each stun', () => {
      const p = new Player({ ...C });
      let lastEnd = -Infinity;
      let wasStunned = false;
      let stuns = 0;
      for (let i = 1; i <= Math.round(10 / DT); i++) {
        p.setTarget({ x: 790, y: 400 });
        const t = i * DT;
        if (frame(p, [ring()])) {
          stuns++;
          expect(t - lastEnd).toBeGreaterThanOrEqual(1.5 - 1e-9);
        }
        if (!p.isStunned() && wasStunned) lastEnd = t;
        wasStunned = p.isStunned();
      }
      expect(stuns).toBeGreaterThanOrEqual(3);
    });
  });

  describe('arming warning in the frame loop (doc 2.4 v7: 0.3 s, no stun)', () => {
    it('no stun while arming even when standing on the band; stun right after arming', () => {
      const p = new Player({ x: 790, y: 400 });
      let walls = [freshRing()];
      let t = 0;
      let stunAt = -1;
      while (t < 1 && stunAt < 0) {
        if (frame(p, walls)) stunAt = t;
        if (stunAt < 0) expect(p.isStunned()).toBe(false);
        for (const w of walls) w.update(DT);
        walls = walls.filter((w) => !w.isExpired());
        t += DT;
      }
      expect(stunAt).toBeGreaterThanOrEqual(WALL.armTime - 1e-9);
      expect(stunAt).toBeLessThan(WALL.armTime + 2 * DT);
    });

    it('a ring spawned by WallSpawner on the player: no stun on the spawn frame, cannot be reached during the warning', () => {
      const p = new Player({ x: 300, y: 200 });
      let walls = [new WallSpawner().spawn(p.position, [])!];
      const w = walls[0];
      expect(frame(p, walls)).toBe(false);
      // Run straight out at full speed: 96 px in 0.3 s < 132 px clear space, so the first stun
      // happens after arming, at the inner touch distance.
      p.setTarget({ x: 300, y: 700 });
      let t = 0;
      while (!p.isStunned() && t < 2) {
        for (const x of walls) x.update(DT); // step 4 of the previous frame
        walls = walls.filter((x) => !x.isExpired());
        if (!w.isArmed()) expect(dist(p.position, w.position)).toBeLessThan(INNER_TOUCH);
        frame(p, walls);
        t += DT;
      }
      expect(p.isStunned()).toBe(true);
      expect(w.isArmed()).toBe(true);
      expect(w.spent).toBe(true);
      expect(dist(p.position, w.position)).toBeGreaterThanOrEqual(INNER_TOUCH);
    });

    it('an arming ring touched by an immune or stunned player is not spent (arming and immunity are separate)', () => {
      const p = new Player({ x: 790, y: 400 });
      p.applyStun(ring());
      const wall = freshRing();
      runFrames(p, [wall], 0.2);
      expect(wall.spent).toBe(false);
    });
  });

  describe('V11: stays inside the arena (F6)', () => {
    it('a stun at the edges and corners leaves the player where it was, inside the arena', () => {
      const cases: Array<[Vec2, Vec2]> = [
        [{ x: R, y: 400 }, { x: R + 140, y: 400 }],
        [{ x: R, y: R }, { x: R + 100, y: R + 100 }],
        [{ x: ARENA.width - R, y: R }, { x: ARENA.width - R - 100, y: R + 100 }],
        [{ x: R, y: ARENA.height - R }, { x: R + 100, y: ARENA.height - R - 100 }],
        [{ x: ARENA.width - R, y: ARENA.height - R }, { x: ARENA.width - R - 100, y: ARENA.height - R - 100 }],
      ];
      for (const [pos, wallCenter] of cases) {
        const p = new Player(pos);
        expect(p.applyStun(ring(wallCenter))).toBe(true);
        expect(p.position).toEqual(pos);
        expect(inArena(p.position)).toBe(true);
        runFrames(p, [ring(wallCenter)], 2.6);
        expect(inArena(p.position)).toBe(true);
      }
    });

    it('ring past the arena edge (doc 2.4 v7): the clamped player cannot reach the off-screen arc', () => {
      // Ring centered on a player in the top-left corner; push toward the corner (off-screen part).
      const p = new Player({ x: R, y: R });
      const wall = ring(p.position, 1000);
      for (const target of [{ x: -500, y: -500 }, { x: -500, y: R }, { x: R, y: -500 }]) {
        p.setTarget(target);
        expect(runFrames(p, [wall], 2)).toBe(0);
        expect(p.position).toEqual({ x: R, y: R });
      }
      expect(wall.spent).toBe(false);
      // The on-screen part is still active: walking into the arena reaches it.
      p.setTarget({ x: 400, y: 400 });
      walkUntilStunned(p, [wall]);
      expect(p.isStunned()).toBe(true);
      expect(inArena(p.position)).toBe(true);
    });

    it('fuzz: random play with real v7 spawning, random targets and stuns never leaves the arena; each ring stuns at most once', () => {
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
          expect(hit.isArmed()).toBe(true);
        }
        if (spawner.update(DT)) {
          const w = spawner.spawn(p.position, walls);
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

  describe('V7: walls are removed 4 s after spawning (doc 3.5 step 4)', () => {
    it('a spawned ring is gone from the list after 4 s; none until the next 15 s check (v19)', () => {
      const spawner = new WallSpawner();
      let walls: StunWall[] = [];
      const p = new Player();
      const spawnTimes = new Map<number, number>();
      for (let i = 1; i <= 60 * 60; i++) {
        const t = i * DT;
        frame(p, walls);
        if (spawner.update(DT)) {
          const w = spawner.spawn(p.position, walls);
          if (w) { walls.push(w); spawnTimes.set(w.id, t); }
        }
        for (const w of walls) w.update(DT);
        walls = walls.filter((w) => !w.isExpired());
        for (const w of walls) expect(t - spawnTimes.get(w.id)!).toBeLessThan(WALL.lifetime + 1e-6);
        const sinceCheck = t % 15;
        if (t > 15 && sinceCheck > 4.05 && sinceCheck < 14.95) expect(walls).toHaveLength(0);
      }
      expect(spawnTimes.size).toBe(4); // checks at 15, 30, 45, 60 s, player at the center
      for (const w of walls) expect(spawnTimes.get(w.id)!).toBeGreaterThan(56 - 1e-6);
    });
  });
});
