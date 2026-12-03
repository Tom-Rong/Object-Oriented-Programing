import { moveProjectiles, removeOutsideProjectiles, resolveProjectileHit } from '../src/core/projectileSteps';
import { Projectile } from '../src/core/Projectile';
import { Player } from '../src/core/Player';
import { StunWall } from '../src/core/StunWall';
import { LAUNCHABLE_TYPES, ProjectileFactory } from '../src/core/ProjectileFactory';
import { Spawner } from '../src/core/Spawner';
import { CollisionSystem } from '../src/core/CollisionSystem';
import { capFrameDt } from '../src/core/frameTime';
import { ARENA, PROJECTILE, WALL } from '../src/core/config';
import { seededRng } from './helpers';

const cs = new CollisionSystem();
const DT = 0.05; // frame cap

/** Runs steps 5 and 6 for one frame with the player already at its end position. */
function frame(player: Player, playerStart: { x: number; y: number }, projectiles: Projectile[], dt = DT) {
  moveProjectiles(projectiles, dt);
  const hit = resolveProjectileHit(player, playerStart, projectiles, dt, cs);
  return { kept: removeOutsideProjectiles(projectiles, ARENA), hit };
}

describe('moveProjectiles and removeOutsideProjectiles (doc 3.5 steps 5-6, V7, F5)', () => {
  it('moves every projectile by velocity * dt', () => {
    const a = new Projectile({ x: 100, y: 100 }, { x: 180, y: 0 });
    const b = new Projectile({ x: 500, y: 500 }, { x: 0, y: -180 });
    moveProjectiles([a, b], 0.5);
    expect(removeOutsideProjectiles([a, b], ARENA)).toEqual([a, b]);
    expect(a.position).toEqual({ x: 190, y: 100 });
    expect(b.position).toEqual({ x: 500, y: 410 });
  });

  it('removes projectiles once fully outside the arena + 20 px on each side, keeps the rest', () => {
    const lim = PROJECTILE.outsideMargin + PROJECTILE.radius; // 26
    const left = new Projectile({ x: -lim + 1, y: 400 }, { x: -180, y: 0 });
    const right = new Projectile({ x: ARENA.width + lim - 1, y: 400 }, { x: 180, y: 0 });
    const top = new Projectile({ x: 640, y: -lim + 1 }, { x: 0, y: -180 });
    const bottom = new Projectile({ x: 640, y: ARENA.height + lim - 1 }, { x: 0, y: 180 });
    const corner = new Projectile({ x: -lim + 1, y: -lim + 1 }, { x: -180, y: -180 });
    const inside = new Projectile({ x: 640, y: 400 }, { x: 180, y: 0 });
    const all = [left, right, top, bottom, corner, inside];
    moveProjectiles(all, DT);
    expect(all).toHaveLength(6); // moving removes nothing
    expect(removeOutsideProjectiles(all, ARENA)).toEqual([inside]);
  });

  it('keeps a projectile still inside the margin and does not mutate the input array', () => {
    const p = new Projectile({ x: -10, y: 400 }, { x: -180, y: 0 });
    const list = [p];
    moveProjectiles(list, DT);
    expect(removeOutsideProjectiles(list, ARENA)).toEqual([p]); // x = -19: still within the margin
    expect(list).toEqual([p]);
  });
});

describe('projectiles pass over walls (doc 2.3 "Projectile vs walls")', () => {
  function snapshot(w: StunWall) {
    return { x: w.position.x, y: w.position.y, radius: w.radius, thickness: w.thickness, remaining: w.remaining, spent: w.spent };
  }

  it.each([
    ['live', false],
    ['spent', true],
  ])('a projectile flies straight through a %s StunWall, unchanged, and the wall is unchanged', (_label, spent) => {
    // Ring centered at (640, 400), r 150, band 8 (146..154). Armed, so it could stun the player.
    const wall = new StunWall({ x: 640, y: 400 });
    wall.update(WALL.armTime);
    expect(wall.isArmed()).toBe(true);
    if (spent) wall.markSpent();
    const before = snapshot(wall);
    expect(before.spent).toBe(spent);

    const start = { x: 300, y: 410 }; // 340 px from the ring center: well outside the band
    const v = { x: 180, y: -20 }; // crosses the band twice (left side, then right side) during the run
    const p = new Projectile({ ...start }, { ...v });
    let list: Projectile[] = [p];
    let t = 0;
    let insideWallFrames = 0;
    let bandCrossings = 0;
    let wasTouching = false;
    for (let i = 0; i < 60; i++) { // 3 s at 50 ms: 300 -> 840 in x, crossing x ~490 and ~790
      moveProjectiles(list, DT);
      list = removeOutsideProjectiles(list, ARENA);
      t += DT;
      expect(list).toEqual([p]); // never removed while inside the arena
      expect(p.velocity).toEqual(v);
      expect(p.position.x).toBeCloseTo(start.x + v.x * t, 9);
      expect(p.position.y).toBeCloseTo(start.y + v.y * t, 9);
      const touchingBand = cs.circleRing({ kind: 'circle', ...p.position, r: p.radius }, wall.getBounds());
      if (touchingBand && !wasTouching) bandCrossings++;
      if (touchingBand) insideWallFrames++;
      wasTouching = touchingBand;
    }
    expect(insideWallFrames).toBeGreaterThan(0); // the path really crossed the band
    expect(bandCrossings).toBe(2); // in through the left side of the ring, out through the right
    expect(snapshot(wall)).toEqual(before);
  });
});

describe('resolveProjectileHit (doc 3.5 step 6, V8, F3)', () => {
  it('a slow projectile overlapping the player at the end of the frame kills it', () => {
    const player = new Player({ x: 640, y: 400 });
    const p = new Projectile({ x: 600, y: 400 }, { x: 180, y: 0 }); // ends at 609: 31 px, no hit yet
    let r = frame(player, { x: 640, y: 400 }, [p]);
    expect(r.hit).toBeNull();
    // Keep flying until it reaches 20 px.
    let frames = 0;
    while (!r.hit && frames < 20) { r = frame(player, { x: 640, y: 400 }, r.kept); frames++; }
    expect(r.hit).toBe(p);
    expect(player.alive).toBe(false);
    expect(Math.abs(p.position.x - 640)).toBeLessThanOrEqual(20 + 180 * DT);
  });

  it('no hit and player stays alive when nothing comes close', () => {
    const player = new Player({ x: 640, y: 400 });
    const p = new Projectile({ x: 0, y: 0 }, { x: 180, y: 0 });
    expect(frame(player, { x: 640, y: 400 }, [p]).hit).toBeNull();
    expect(player.alive).toBe(true);
    expect(resolveProjectileHit(player, player.position, [], DT, cs)).toBeNull();
  });

  // V8: one 50 ms frame, the projectile's start and end are both far from the player.
  it.each([450, 2000, 10000])('head-on at %d px/s cannot tunnel through a still player', (speed) => {
    const player = new Player({ x: 640, y: 400 });
    const travel = speed * DT;
    const p = new Projectile({ x: 640 - travel / 2, y: 400 }, { x: speed, y: 0 });
    // A plain end-of-frame overlap test would miss when travel / 2 > 20.
    const { hit } = frame(player, { x: 640, y: 400 }, [p]);
    expect(hit).toBe(p);
    expect(player.alive).toBe(false);
  });

  it.each([450, 2000, 10000])('at an angle at %d px/s crossing the player mid-frame is a hit', (speed) => {
    const player = new Player({ x: 640, y: 400 });
    const travel = speed * DT;
    const dir = { x: Math.cos(Math.PI / 6), y: Math.sin(Math.PI / 6) };
    const start = { x: 640 - dir.x * travel * 0.5, y: 400 - dir.y * travel * 0.5 + 15 }; // passes 15 * cos(30) ~ 13 px off-center
    const p = new Projectile(start, { x: dir.x * speed, y: dir.y * speed });
    expect(frame(player, { x: 640, y: 400 }, [p]).hit).toBe(p);
  });

  it('player also moving (320 px/s) into a fast projectile path is a hit', () => {
    const player = new Player({ x: 640, y: 400 });
    const start = { x: 640, y: 400 };
    player.setTarget({ x: 640, y: 600 });
    player.update(DT); // moves 16 px down to (640, 416)
    expect(player.position).toEqual({ x: 640, y: 416 });
    // Projectile moving right along y = 425 at 10000 px/s (390 -> 890), crossing x = 640 at t = 0.5,
    // when the player is at y = 408 (17 px). From the player's start (y 400) it would be 25 px: a miss.
    const p = new Projectile({ x: 390, y: 425 }, { x: 10000, y: 0 });
    expect(frame(player, start, [p]).hit).toBe(p);
  });

  it('player moving away from a fast projectile path: hit only if the closest approach is <= 20 px', () => {
    // Player moves up 16 px (400 -> 384); projectile 390 -> 890 along y. Relative motion
    // v = (-500, -16), d0 = (250, 400 - y): closest distance |d0 x v| / |v| = 20 at y = 412.01024.
    const mk = (y: number) => {
      const player = new Player({ x: 640, y: 400 });
      player.setTarget({ x: 640, y: 0 });
      player.update(DT);
      const p = new Projectile({ x: 390, y }, { x: 10000, y: 0 });
      return frame(player, { x: 640, y: 400 }, [p]).hit;
    };
    expect(mk(412)).not.toBeNull();
    expect(mk(412.02)).toBeNull();
  });

  it('near miss at 20.01 px is not a hit and exactly 20 px is (fast, one frame)', () => {
    const run = (y: number) => {
      const player = new Player({ x: 640, y: 400 });
      const p = new Projectile({ x: 390, y }, { x: 10000, y: 0 }); // 390 -> 890 in one frame
      return frame(player, { x: 640, y: 400 }, [p]).hit;
    };
    expect(run(420)).not.toBeNull();
    expect(run(380)).not.toBeNull();
    expect(run(420.01)).toBeNull();
    expect(run(379.99)).toBeNull();
  });

  it('a projectile spawned this frame is checked from its spawn point (start = position - v * dt)', () => {
    const player = new Player({ x: 20, y: 400 });
    const p = new Projectile({ x: 0, y: 400 }, { x: 180, y: 0 }); // starts touching the player (20 px)
    p.update(DT);
    // Moving right through the player also hits; this just checks the reconstruction.
    expect(resolveProjectileHit(player, { x: 20, y: 400 }, [p], DT, cs)).toBe(p);
  });

  it('projectiles are lethal while the player is stunned (doc 2.3 v6)', () => {
    const player = new Player({ x: 640, y: 400 });
    expect(player.applyStun(new StunWall({ x: 640, y: 400 }))).toBe(true);
    expect(player.isStunned()).toBe(true);
    const p = new Projectile({ x: 600, y: 400 }, { x: 1000, y: 0 });
    expect(frame(player, { x: 640, y: 400 }, [p]).hit).toBe(p);
    expect(player.alive).toBe(false);
  });

  it('projectiles are lethal while the player is immune (immunity only applies to walls)', () => {
    const player = new Player({ x: 640, y: 400 });
    player.applyStun(new StunWall({ x: 640, y: 400 }));
    player.update(1.0);
    expect(player.isImmune()).toBe(true);
    const p = new Projectile({ x: 600, y: 400 }, { x: 1000, y: 0 });
    expect(frame(player, { x: 640, y: 400 }, [p]).hit).toBe(p);
    expect(player.alive).toBe(false);
  });

  it('a dead player is not hit again (returns null)', () => {
    const player = new Player({ x: 640, y: 400 });
    player.alive = false;
    const p = new Projectile({ x: 640, y: 400 }, { x: 0, y: 0 });
    expect(resolveProjectileHit(player, { x: 640, y: 400 }, [p], DT, cs)).toBeNull();
  });

  it('fuzz: no projectile aimed through a still player escapes detection at up to 2.5x speed', () => {
    const rng = seededRng(99);
    const spawner = new Spawner(ARENA);
    for (let i = 0; i < 500; i++) {
      const player = new Player({ x: 100 + rng() * 1080, y: 100 + rng() * 600 });
      let list = [spawner.spawn(player.position, PROJECTILE.baseSpeed * 2.5, rng)];
      let hit = null;
      for (let f = 0; f < 200 && !hit && list.length; f++) {
        const start = { x: player.position.x, y: player.position.y };
        const r = frame(player, start, list);
        list = r.kept;
        hit = r.hit;
      }
      expect(hit).not.toBeNull();
    }
  });
});

describe('long simulated run (F5: projectile count stays bounded)', () => {
  function simulate(seconds: number, dtFor: (i: number) => number, seed: number, movePlayer: boolean) {
    const rng = seededRng(seed);
    const spawner = new Spawner(ARENA, new ProjectileFactory([LAUNCHABLE_TYPES[0]])); // Bolts only; ProjectileTypes.test.ts mixes types
    const player = new Player();
    let projectiles: Projectile[] = [];
    let spawned = 0;
    let maxAlive = 0;
    let t = 0;
    for (let i = 0; t < seconds; i++) {
      const dt = dtFor(i);
      t += dt;
      if (movePlayer && i % 40 === 0) player.setTarget({ x: rng() * ARENA.width, y: rng() * ARENA.height });
      player.update(dt);
      let due = spawner.update(dt, PROJECTILE.baseInterval);
      while (due) {
        projectiles.push(spawner.spawn(player.position, PROJECTILE.baseSpeed, rng));
        spawned++;
        due = spawner.update(0, PROJECTILE.baseInterval);
      }
      moveProjectiles(projectiles, dt);
      projectiles = removeOutsideProjectiles(projectiles, ARENA);
      maxAlive = Math.max(maxAlive, projectiles.length);
    }
    return { spawned, maxAlive, alive: projectiles.length };
  }

  // Longest possible flight: corner to opposite corner + margin, ~(1509 + 26 + 26) / 180 ~ 8.7 s.
  it('10 minutes at the 50 ms cap with a still player: <= 10 alive at once, 600 spawned', () => {
    const r = simulate(600, () => DT, 1, false);
    expect(r.spawned).toBe(600);
    expect(r.maxAlive).toBeLessThanOrEqual(10);
  });

  it('10 minutes with a moving player and jittery frames through the dt cap', () => {
    const jitter = seededRng(5);
    const r = simulate(600, () => capFrameDt(jitter() < 0.01 ? 2000 : 8 + jitter() * 30), 2, true);
    expect(r.spawned).toBeGreaterThanOrEqual(599);
    expect(r.maxAlive).toBeLessThanOrEqual(10);
    expect(r.alive).toBeLessThanOrEqual(10);
  });
});
