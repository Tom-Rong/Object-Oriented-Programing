import { Projectile } from '../src/core/Projectile';
import { Hazard } from '../src/core/Hazard';
import { Crescent } from '../src/core/projectiles/Crescent';
import { SeekerStar } from '../src/core/projectiles/SeekerStar';
import { LAUNCHABLE_TYPES, ProjectileFactory } from '../src/core/ProjectileFactory';
import { Spawner } from '../src/core/Spawner';
import { Player } from '../src/core/Player';
import { StunWall } from '../src/core/StunWall';
import { CollisionSystem } from '../src/core/CollisionSystem';
import { moveProjectiles, removeOutsideProjectiles, resolveProjectileHit, retargetProjectiles } from '../src/core/projectileSteps';
import { ARENA, CRESCENT, SEEKER } from '../src/core/config';
import type { Vec2 } from '../src/core/interfaces';
import { seededRng } from './helpers';

const cs = new CollisionSystem();
const W = ARENA.width;
const H = ARENA.height;
const DT = 0.05;
const CRESCENT_TYPE = LAUNCHABLE_TYPES[3];
const SEEKER_TYPE = LAUNCHABLE_TYPES[4];
const speedOf = (p: Projectile) => Math.hypot(p.velocity.x, p.velocity.y);
const centerInside = (p: Vec2) => p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H;

/** One frame of doc 3.5 steps 5-6 with the player standing at `player.position`. */
function frame(player: Player, list: Projectile[], dt = DT) {
  const start = { ...player.position };
  moveProjectiles(list, dt);
  retargetProjectiles(list, player.position);
  const hit = resolveProjectileHit(player, start, list, dt, cs);
  return { hit, kept: removeOutsideProjectiles(list, ARENA) };
}

/** Spawns one projectile of `type`: the first rng value picks the type (ignored), the second the border point. */
function launch(type: typeof CRESCENT_TYPE, target: Vec2, roll: number, speed = 180): Projectile {
  const spawner = new Spawner(ARENA, new ProjectileFactory([type]));
  let first = true;
  return spawner.spawn(target, speed, () => { const r = first ? 0 : roll; first = false; return r; });
}

describe('config (doc 2.8)', () => {
  it('Crescent: radius 18 (v16), 1.1x, returns 200 px along its side; Seeker star: radius 9, 1.0x, no turn under 120 px', () => {
    expect(CRESCENT).toEqual({ radius: 18, speed: 1.1, returnShift: 200 });
    expect(SEEKER).toEqual({ radius: 9, speed: 1.0, noTurnDistance: 120 });
  });
});

describe('Crescent (doc 2.8, V15)', () => {
  it('is a lethal circle of radius 18 (reach 18, v16: larger than the player), kind crescent, speed 1.1x', () => {
    const p = new Crescent({ x: 100, y: -18 }, { x: 0, y: 198 });
    expect(p).toBeInstanceOf(Hazard);
    expect(p.lethal).toBe(true);
    expect(p.kind).toBe('crescent');
    expect(p.getBounds()).toEqual({ kind: 'circle', x: 100, y: -18, r: 18 });
    expect(p.reach).toBe(18);
    expect(p.radius).toBeGreaterThan(14); // the player's radius
    expect(CRESCENT_TYPE.speed).toBe(1.1);
    expect(speedOf(launch(CRESCENT_TYPE, { x: 640, y: 400 }, 0.3))).toBeCloseTo(198, 9);
  });

  it.each([
    ['top, more room to the right', { x: 300, y: -18 }, { x: 500, y: 0 }],
    ['top, more room to the left', { x: 1200, y: -18 }, { x: 1000, y: 0 }],
    ['top, exact middle goes right', { x: 640, y: -18 }, { x: 840, y: 0 }],
    ['bottom', { x: 1000, y: H + 18 }, { x: 800, y: H }],
    ['left', { x: -18, y: 100 }, { x: 0, y: 300 }],
    ['right', { x: W + 14, y: 700 }, { x: W, y: 500 }],
    ['top-left corner (top side)', { x: 0, y: -18 }, { x: 200, y: 0 }],
    ['left side, start beside the corner', { x: -18, y: 0 }, { x: 0, y: 200 }],
    ['inside: nearest side (bottom)', { x: 300, y: 790 }, { x: 500, y: H }],
  ])('return point, %s: 200 px along its starting side', (_n, start, expected) => {
    expect(Crescent.returnPointFor(start, ARENA)).toEqual(expected);
  });

  it('crosses, turns once at the end of the frame its center leaves the far edge, flies back and out', () => {
    const p = new Crescent({ x: 300, y: -18 }, { x: 0, y: 198 });
    let list: Projectile[] = [p];
    let turnFrame = -1;
    let frames = 0;
    let velocity = { ...p.velocity };
    while (list.length) {
      const before = { ...p.position };
      moveProjectiles(list, DT);
      // Every frame is one straight move with the velocity it had at the start of the frame.
      expect(p.lastMove.x).toBeCloseTo(velocity.x * DT, 9);
      expect(p.lastMove.y).toBeCloseTo(velocity.y * DT, 9);
      expect(p.position.x).toBeCloseTo(before.x + p.lastMove.x, 9);
      if (p.turned && turnFrame < 0) {
        turnFrame = frames;
        expect(p.position.y).toBeGreaterThan(H); // center just past the far edge
        expect(before.y).toBeLessThanOrEqual(H);
      }
      expect(speedOf(p)).toBeCloseTo(198, 9); // keeps its speed
      velocity = { ...p.velocity };
      list = removeOutsideProjectiles(list, ARENA);
      if (turnFrame < 0) expect(list).toEqual([p]); // never removed before it turns
      frames++;
      expect(frames).toBeLessThan(400);
    }
    expect(turnFrame).toBeGreaterThan(0);
    // Back toward (500, 0) and out over the top side.
    expect(p.velocity.x).toBeGreaterThan(0);
    expect(p.velocity.y).toBeLessThan(0);
    expect(p.position.y + p.reach).toBeLessThan(-20);
    const dir = { x: 500 - 300, y: 0 - (-18 + 198 * DT * (turnFrame + 1)) };
    const len = Math.hypot(dir.x, dir.y);
    expect(p.velocity.x).toBeCloseTo((dir.x / len) * 198, 6);
  });

  it('v16 radius 18: at the fastest speed and longest frame it turns at most 24.75 px outside, well before removal (18 + 20 px)', () => {
    const worstMove = 450 * CRESCENT.speed * 0.05; // speed cap x 1.1, 50 ms frame cap
    expect(worstMove).toBeCloseTo(24.75, 9);
    expect(worstMove).toBeLessThan(CRESCENT.radius + 20);
    // Leaves the bottom edge on the frame after being exactly on it: still kept after the turn.
    const p = new Crescent({ x: 300, y: -18 }, { x: 0, y: worstMove / 0.05 });
    while (p.position.y < H) p.update(0.001);
    p.position = { x: 300, y: H };
    let list: Projectile[] = [p];
    moveProjectiles(list, 0.05);
    expect(p.turned).toBe(true);
    list = removeOutsideProjectiles(list, ARENA);
    expect(list).toEqual([p]);
  });

  it('turns only once: leaving again after the return trip does not turn it again', () => {
    const p = new Crescent({ x: 300, y: -18 }, { x: 0, y: 198 });
    for (let i = 0; i < 300; i++) p.update(DT);
    const v = { ...p.velocity };
    expect(p.turned).toBe(true);
    for (let i = 0; i < 100; i++) p.update(DT);
    expect(p.velocity).toEqual(v);
  });

  it('a center that is inside only in the middle of one frame (corner clip) still counts as having entered', () => {
    const p = new Crescent({ x: -10, y: 15 }, { x: 400, y: -400 }); // (-10, 15) -> (10, -5) through (0, 5)
    p.update(DT);
    expect(centerInside(p.position)).toBe(false);
    expect(p.turned).toBe(true);
    const target = { x: 0, y: 215 }; // left side: 200 px down from y = 15
    const len = Math.hypot(target.x - 10, target.y + 5);
    expect(p.velocity.x).toBeCloseTo(((target.x - 10) / len) * Math.hypot(400, 400), 9);
  });

  it('one that never had its center inside does not turn and is removed normally', () => {
    const p = new Crescent({ x: -18, y: 400 }, { x: -198, y: 0 });
    let list: Projectile[] = [p];
    for (let i = 0; i < 20 && list.length; i++) {
      moveProjectiles(list, DT);
      list = removeOutsideProjectiles(list, ARENA);
    }
    expect(list).toEqual([]);
    expect(p.turned).toBe(false);
  });

  it('zero or negative dt does not move or turn it', () => {
    const p = new Crescent({ x: 300, y: 790 }, { x: 0, y: 198 });
    p.update(0);
    p.update(-1);
    expect(p.position).toEqual({ x: 300, y: 790 });
    expect(p.turned).toBe(false);
  });

  it('the hit check of the turn frame uses the straight move of that frame (not the new direction)', () => {
    const p = new Crescent({ x: 300, y: -18 }, { x: 0, y: 198 });
    while (p.position.y < 700) p.update(0.01);
    const player = new Player({ x: 300, y: 786 });
    const r = frame(player, [p], 0.6); // y ~700 -> ~819: crosses the player, then turns
    expect(p.turned).toBe(true);
    expect(r.hit).toBe(p);
  });

  it('kills a still player standing only on its return path, also while stunned or immune', () => {
    const probe = new Crescent({ x: 300, y: -18 }, { x: 0, y: 198 });
    while (!probe.turned) probe.update(DT);
    const u = { x: probe.velocity.x / 198, y: probe.velocity.y / 198 };
    const spot = { x: probe.position.x + u.x * 400, y: probe.position.y + u.y * 400 }; // ~100 px from x = 300
    expect(Math.abs(spot.x - 300)).toBeGreaterThan(14 + 18);
    for (const wait of [-1, 0, 1.0]) {
      const player = new Player(spot);
      if (wait >= 0) {
        player.applyStun(new StunWall(spot));
        player.update(wait);
      }
      let list: Projectile[] = [new Crescent({ x: 300, y: -18 }, { x: 0, y: 198 })];
      let hit: Projectile | null = null;
      let turned = false;
      for (let i = 0; i < 400 && !hit && list.length; i++) {
        const r = frame(player, list);
        hit = r.hit;
        turned = (list[0] as Crescent).turned;
        list = r.kept;
      }
      expect(hit).not.toBeNull();
      expect(turned).toBe(true); // hit on the way back
    }
  });

  it('from every part of the border and toward many places: enters, turns once outside, comes back and leaves', () => {
    const rng = seededRng(41);
    const targets = [{ x: 640, y: 400 }, { x: 14, y: 14 }, { x: W - 14, y: H - 14 }, { x: 640, y: 14 }, { x: 14, y: 400 }];
    for (let i = 0; i <= 200; i++) {
      for (const target of [...targets, { x: 14 + rng() * (W - 28), y: 14 + rng() * (H - 28) }]) {
        const p = launch(CRESCENT_TYPE, target, i / 200, 450) as Crescent;
        let list: Projectile[] = [p];
        let t = 0;
        let turns = 0;
        let wasTurned = false;
        while (list.length) {
          moveProjectiles(list, DT);
          if (p.turned && !wasTurned) {
            turns++;
            expect(centerInside(p.position)).toBe(false);
          }
          wasTurned = p.turned;
          list = removeOutsideProjectiles(list, ARENA);
          if (!p.turned) expect(list).toEqual([p]);
          t += DT;
          expect(t).toBeLessThan(30);
        }
        expect(turns).toBe(1);
        expect(speedOf(p)).toBeCloseTo(450 * 1.1, 6);
      }
    }
  });
});

describe('Seeker star (doc 2.8, V15)', () => {
  it('is a lethal circle of radius 9 (reach 9), kind seeker, speed 1.0x', () => {
    const p = new SeekerStar({ x: 0, y: 400 }, { x: 180, y: 0 }, { x: 640, y: 400 });
    expect(p).toBeInstanceOf(Hazard);
    expect(p.lethal).toBe(true);
    expect(p.kind).toBe('seeker');
    expect(p.getBounds()).toEqual({ kind: 'circle', x: 0, y: 400, r: 9 });
    expect(p.reach).toBe(9);
    expect(SEEKER_TYPE.speed).toBe(1.0);
    expect(p.decideAfter).toBe(320);
  });

  it('the Spawner passes the real aim point: it decides halfway from its start to the player at spawn time', () => {
    const target = { x: 640, y: 400 };
    const p = launch(SEEKER_TYPE, target, 0.25) as SeekerStar;
    expect(p.decideAfter).toBeCloseTo(Math.hypot(target.x - p.position.x, target.y - p.position.y) / 2, 9);
    const nan = launch(SEEKER_TYPE, { x: NaN, y: 0 }, 0.25) as SeekerStar; // aims at the arena center instead
    expect(nan.decideAfter).toBeCloseTo(Math.hypot(640 - nan.position.x, 400 - nan.position.y) / 2, 9);
  });

  it('before halfway retarget does nothing; at halfway it turns toward the player, keeping its speed', () => {
    const p = new SeekerStar({ x: 0, y: 400 }, { x: 200, y: 0 }, { x: 800, y: 400 }); // decides after 400 px
    const player = { x: 400, y: 100 };
    p.update(1.95); // 390 px
    p.retarget(player);
    expect(p.decided).toBe(false);
    expect(p.velocity).toEqual({ x: 200, y: 0 });
    p.update(0.05); // 400 px: halfway; this frame's move was straight
    expect(p.lastMove).toEqual({ x: 10, y: 0 });
    p.retarget(player);
    expect(p.decided).toBe(true);
    expect(p.turned).toBe(true);
    expect(p.velocity.x).toBeCloseTo(0, 9);
    expect(p.velocity.y).toBeCloseTo(-200, 9);
  });

  it.each([[119.99, false], [120, true], [500, true]])('player %d px away at the decision: turns = %s', (d, turns) => {
    const p = new SeekerStar({ x: 0, y: 400 }, { x: 200, y: 0 }, { x: 800, y: 400 });
    p.update(2);
    p.retarget({ x: 400, y: 400 + d });
    expect(p.decided).toBe(true);
    expect(p.turned).toBe(turns);
    expect(p.velocity.y > 0).toBe(turns);
  });

  it('decides only once: a near player means it never turns, and after a turn it never turns again', () => {
    const near = new SeekerStar({ x: 0, y: 400 }, { x: 200, y: 0 }, { x: 800, y: 400 });
    near.update(2);
    near.retarget({ x: 450, y: 400 });
    near.update(1);
    near.retarget({ x: 600, y: 0 });
    expect(near.turned).toBe(false);
    expect(near.velocity).toEqual({ x: 200, y: 0 });

    const far = new SeekerStar({ x: 0, y: 400 }, { x: 200, y: 0 }, { x: 800, y: 400 });
    far.update(2);
    far.retarget({ x: 400, y: 0 });
    const v = { ...far.velocity };
    far.update(0.5);
    far.retarget({ x: 1200, y: 800 });
    expect(far.velocity).toEqual(v);
  });

  it('a long frame that goes past halfway turns at the end of that frame, from where it is then', () => {
    const p = new SeekerStar({ x: 0, y: 400 }, { x: 200, y: 0 }, { x: 800, y: 400 });
    p.update(3); // 600 px, past halfway
    expect(p.position).toEqual({ x: 600, y: 400 });
    p.retarget({ x: 600, y: 100 });
    expect(p.velocity.x).toBeCloseTo(0, 9);
    expect(p.velocity.y).toBeCloseTo(-200, 9);
  });

  it('kills a player who moved away from the aim point after the spawn (it turns toward them)', () => {
    for (let i = 0; i < 50; i++) {
      const roll = i / 50;
      const player = new Player({ x: 640, y: 400 });
      const p = launch(SEEKER_TYPE, player.position, roll) as SeekerStar;
      // The player steps 250 px sideways from the path: the first path misses it, and at the decision
      // it is at least 250 px away, so the star turns.
      const n = { x: -p.velocity.y / speedOf(p), y: p.velocity.x / speedOf(p) };
      player.position = { x: 640 + n.x * 250, y: 400 + n.y * 250 };
      let list: Projectile[] = [p];
      let hit: Projectile | null = null;
      for (let f = 0; f < 400 && !hit && list.length; f++) {
        const r = frame(player, list);
        hit = r.hit;
        list = r.kept;
      }
      expect(p.turned).toBe(true);
      expect(hit).toBe(p);
    }
  });

  it('from every part of the border with a player who keeps moving: always decides inside, keeps its speed and leaves', () => {
    const rng = seededRng(42);
    for (let i = 0; i <= 300; i++) {
      const player = new Player({ x: 14 + rng() * (W - 28), y: 14 + rng() * (H - 28) });
      const p = launch(SEEKER_TYPE, player.position, i / 300, 180 + rng() * 270) as SeekerStar;
      const speed = speedOf(p);
      let list: Projectile[] = [p];
      let t = 0;
      while (list.length) {
        if (Math.floor(t / 0.5) !== Math.floor((t + DT) / 0.5)) player.setTarget({ x: rng() * W, y: rng() * H });
        player.update(DT);
        const before = { ...p.position };
        const wasDecided = p.decided;
        moveProjectiles(list, DT);
        retargetProjectiles(list, player.position);
        if (p.decided && !wasDecided) expect(centerInside(p.position)).toBe(true);
        expect(Math.hypot(p.position.x - before.x, p.position.y - before.y)).toBeCloseTo(speed * DT, 6);
        list = removeOutsideProjectiles(list, ARENA);
        t += DT;
        expect(t).toBeLessThan(30);
      }
      expect(p.decided).toBe(true);
      expect(speedOf(p)).toBeCloseTo(speed, 6);
    }
  });
});

describe('retargetProjectiles (doc 3.5 step 5, 2.8 Turn details)', () => {
  it('only passes the player position to projectiles that can retarget; others are untouched', () => {
    const bolt = new Projectile({ x: 0, y: 400 }, { x: 180, y: 0 });
    const crescent = new Crescent({ x: 0, y: 400 }, { x: 180, y: 0 });
    const star = new SeekerStar({ x: 0, y: 400 }, { x: 180, y: 0 }, { x: 0, y: 400 }); // decides at once
    retargetProjectiles([bolt, crescent, star], { x: 0, y: 0 });
    expect(bolt.velocity).toEqual({ x: 180, y: 0 });
    expect(crescent.velocity).toEqual({ x: 180, y: 0 });
    expect(star.turned).toBe(true);
    expect(star.velocity.y).toBeCloseTo(-180, 9);
  });
});
