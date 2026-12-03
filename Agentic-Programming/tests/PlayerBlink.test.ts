import { Player } from '../src/core/Player';
import { StunWall } from '../src/core/StunWall';
import { Projectile } from '../src/core/Projectile';
import { CollisionSystem } from '../src/core/CollisionSystem';
import { resolveWallStun } from '../src/core/wallStun';
import { moveProjectiles, removeOutsideProjectiles, resolveProjectileHit } from '../src/core/projectileSteps';
import { ARENA, WALL } from '../src/core/config';

const cs = new CollisionSystem();
const C = { x: 640, y: 400 };
const DT = 0.05;
const armed = (c = C) => { const w = new StunWall(c); w.update(WALL.armTime); return w; };

/** Frame steps 1-3 with a blink. */
function blinkFrame(p: Player, cursor: { x: number; y: number }, walls: StunWall[]) {
  const blinked = p.blink(cursor);
  p.update(DT);
  return { blinked, hit: resolveWallStun(p, walls, cs) };
}

describe('Player.blink (doc 2.3 Blink details v9, V5, V11)', () => {
  it('lands exactly on a near cursor and still uses the cooldown', () => {
    const p = new Player(C);
    expect(p.blinkRemaining()).toBe(0);
    expect(p.blink({ x: 641.5, y: 399 })).toBe(true);
    expect(p.position).toEqual({ x: 641.5, y: 399 });
    expect(p.blinkRemaining()).toBe(3);
  });

  it('moves 150 px toward a far cursor, then is blocked for 3 s', () => {
    const p = new Player(C);
    expect(p.blink({ x: 1200, y: 400 })).toBe(true);
    expect(p.position).toEqual({ x: 790, y: 400 });
    for (let i = 0; i < 59; i++) p.update(DT);
    const left = p.blinkRemaining();
    expect(p.blink({ x: 0, y: 400 })).toBe(false);
    expect(p.blinkRemaining()).toBe(left); // a refused press does not restart the cooldown
    expect(p.position).toEqual({ x: 790, y: 400 });
    p.update(DT);
    expect(p.blinkRemaining()).toBe(0);
    expect(p.blink({ x: 0, y: 400 })).toBe(true);
    expect(p.position).toEqual(C);
  });

  it('clears the move target; a new one can be set afterwards', () => {
    const p = new Player(C);
    p.setTarget({ x: 100, y: 100 });
    p.blink({ x: 700, y: 400 });
    expect(p.getTarget()).toBeNull();
    p.update(DT);
    expect(p.position).toEqual({ x: 700, y: 400 });
    p.setTarget({ x: 100, y: 100 });
    expect(p.getTarget()).toEqual({ x: 100, y: 100 });
  });

  it.each([
    [{ x: 1200, y: 400 }, { x: 9999, y: 400 }, { x: 1266, y: 400 }],
    [{ x: 1200, y: 400 }, { x: 1279, y: 400 }, { x: 1266, y: 400 }], // near cursor past the limit
    [{ x: 640, y: 20 }, { x: 640, y: -500 }, { x: 640, y: 14 }],
    [{ x: 640, y: 780 }, { x: 640, y: 799 }, { x: 640, y: 786 }],
    [{ x: 1250, y: 770 }, { x: 1280, y: 800 }, { x: 1266, y: 786 }],
    [{ x: 14, y: 14 }, { x: 0, y: 0 }, { x: 14, y: 14 }], // moves 0 px, still a blink
  ])('arena clamp: from %o toward %o lands at %o and uses the cooldown', (from, cursor, end) => {
    const p = new Player(from);
    expect(p.blink(cursor)).toBe(true);
    expect(p.position).toEqual(end);
    expect(p.blinkRemaining()).toBe(3);
  });

  it('clamps per axis: the other axis keeps its full part', () => {
    const p = new Player({ x: 30, y: 400 });
    p.blink({ x: 30 - 300, y: 400 + 400 }); // unclamped landing (-60, 520)
    expect(p.position.x).toBe(14);
    expect(p.position.y).toBeCloseTo(520, 9);
  });

  it('stunned: ignored with no cooldown used; works again once the stun ends', () => {
    const p = new Player(C);
    p.applyStun(armed());
    expect(p.blink({ x: 700, y: 400 })).toBe(false);
    expect(p.position).toEqual(C);
    expect(p.blinkRemaining()).toBe(0);
    p.update(1.0);
    expect(p.position).toEqual(C); // the press was not buffered
    expect(p.blink({ x: 700, y: 400 })).toBe(true);
  });

  it('dead: ignored with no cooldown used', () => {
    const p = new Player(C);
    p.alive = false;
    expect(p.blink({ x: 700, y: 400 })).toBe(false);
    expect(p.position).toEqual(C);
    expect(p.blinkRemaining()).toBe(0);
  });

  it('cursor exactly on the player: ignored, no cooldown used, target kept', () => {
    const p = new Player(C);
    p.setTarget({ x: 100, y: 100 });
    expect(p.blink(C)).toBe(false);
    expect(p.blinkRemaining()).toBe(0);
    expect(p.getTarget()).toEqual({ x: 100, y: 100 });
  });

  it('a refused blink on cooldown keeps the move target', () => {
    const p = new Player(C);
    p.blink({ x: 700, y: 400 });
    p.setTarget({ x: 100, y: 100 });
    expect(p.blink({ x: 0, y: 0 })).toBe(false);
    expect(p.getTarget()).toEqual({ x: 100, y: 100 });
  });

  it('the cooldown ticks while stunned', () => {
    const p = new Player(C);
    p.blink({ x: 700, y: 400 });
    p.applyStun(armed());
    p.update(0.5);
    expect(p.isStunned()).toBe(true);
    expect(p.blinkRemaining()).toBeCloseTo(2.5, 9);
  });
});

describe('blink vs ring (doc 2.3 v9, 3.5 steps 1-3)', () => {
  it('passes over an armed ring from inside to outside without a stun', () => {
    const p = new Player({ x: C.x + 30, y: 400 });
    const w = armed();
    expect(blinkFrame(p, { x: 1200, y: 400 }, [w])).toEqual({ blinked: true, hit: null });
    expect(p.position).toEqual({ x: C.x + 180, y: 400 });
    expect(w.spent).toBe(false);
  });

  it('passes over an armed ring from outside to inside', () => {
    const p = new Player({ x: C.x - 200, y: 400 });
    expect(blinkFrame(p, C, [armed()]).hit).toBeNull();
    expect(p.position).toEqual({ x: C.x - 50, y: 400 });
  });

  it('a full blink from the ring center lands on the band: step 1 does not stun, step 3 does', () => {
    const p = new Player(C);
    const w = armed();
    p.blink({ x: 1200, y: 400 });
    expect(p.isStunned()).toBe(false);
    p.update(DT);
    expect(resolveWallStun(p, [w], cs)).toBe(w);
    expect(p.isStunned()).toBe(true);
    expect(w.spent).toBe(true);
    expect(p.position).toEqual({ x: 790, y: 400 });
  });

  it.each([[17, true], [18, true], [18.01, false]])('full blink from %d px off center: stunned = %s', (off, stunned) => {
    const p = new Player({ x: C.x + off, y: 400 });
    expect(blinkFrame(p, { x: 1200, y: 400 }, [armed()]).hit !== null).toBe(stunned);
  });

  it('a blink starting on the band is not blocked', () => {
    const p = new Player({ x: C.x + 150, y: 400 });
    expect(blinkFrame(p, C, [armed()]).hit).toBeNull();
    expect(p.position).toEqual(C);
  });

  it('landing on an arming ring does not stun, but it stuns once armed if still there', () => {
    const p = new Player(C);
    const w = new StunWall(C);
    expect(blinkFrame(p, { x: 1200, y: 400 }, [w]).hit).toBeNull();
    w.update(WALL.armTime);
    expect(resolveWallStun(p, [w], cs)).toBe(w);
  });

  it('landing on a spent ring does not stun', () => {
    const p = new Player(C);
    const w = armed();
    w.markSpent();
    expect(blinkFrame(p, { x: 1200, y: 400 }, [w]).hit).toBeNull();
    expect(p.position).toEqual({ x: 790, y: 400 });
  });

  it('landing on an armed ring while immune does not stun', () => {
    const p = new Player(C);
    p.applyStun(armed());
    p.update(1.0);
    expect(p.isImmune()).toBe(true);
    const w = armed();
    expect(blinkFrame(p, { x: 1200, y: 400 }, [w])).toEqual({ blinked: true, hit: null });
    expect(w.spent).toBe(false);
  });
});

describe('blink vs projectiles (doc 2.3 v9, 3.5 step 6)', () => {
  /** Steps 1, 2, 5, 6 with playerStart taken right after the blink, as in GameScene. */
  function frame(p: Player, proj: Projectile) {
    p.blink({ x: 1200, y: 400 }); // (640, 400) -> (790, 400)
    const playerStart = { ...p.position };
    p.update(DT);
    moveProjectiles([proj], DT);
    return resolveProjectileHit(p, playerStart, [proj], DT, cs);
  }

  it('a projectile between start and landing does not hit', () => {
    const p = new Player(C);
    expect(frame(p, new Projectile({ x: 715, y: 400 }, { x: 0, y: 180 }))).toBeNull();
    expect(p.alive).toBe(true);
  });

  it('with the position before the blink as playerStart that projectile would hit', () => {
    const p = new Player(C);
    p.blink({ x: 1200, y: 400 });
    expect(resolveProjectileHit(p, C, [new Projectile({ x: 715, y: 400 }, { x: 0, y: 180 })], DT, cs)).not.toBeNull();
  });

  it('a projectile about to hit the old spot is dodged', () => {
    expect(frame(new Player(C), new Projectile({ x: 640, y: 421 }, { x: 0, y: -180 }))).toBeNull();
  });

  it('landing on a projectile is a hit, even if it leaves during the frame', () => {
    const p = new Player(C);
    const proj = new Projectile({ x: 790, y: 418 }, { x: 0, y: 450 }); // 18 px, then 40.5 px
    expect(frame(p, proj)).toBe(proj);
    expect(p.alive).toBe(false);
  });

  it('a projectile reaching the landing spot in the same frame is a hit', () => {
    const proj = new Projectile({ x: 790, y: 425 }, { x: 0, y: -180 }); // 25 -> 16 px
    expect(frame(new Player(C), proj)).toBe(proj);
  });

  // Regression (doc 2.6 F3 v9): the projectile starts 18 px from the landing spot, just outside the
  // edge, and passes the removal margin in the same 50 ms frame.
  describe.each([
    ['left', { x: 100, y: 400 }, { x: 0, y: 400 }, { x: -4, y: 400 }, { x: -450, y: 0 }],
    ['right', { x: 1180, y: 400 }, { x: 1280, y: 400 }, { x: 1284, y: 400 }, { x: 450, y: 0 }],
    ['top', { x: 640, y: 100 }, { x: 640, y: 0 }, { x: 640, y: -4 }, { x: 0, y: -450 }],
    ['bottom', { x: 640, y: 700 }, { x: 640, y: 800 }, { x: 640, y: 804 }, { x: 0, y: 450 }],
  ])('blink onto a projectile leaving over the %s edge', (_side, from, cursor, at, velocity) => {
    function setup() {
      const p = new Player(from);
      p.blink(cursor);
      const playerStart = { ...p.position };
      p.update(DT);
      const proj = new Projectile(at, velocity);
      moveProjectiles([proj], DT);
      return { p, playerStart, proj };
    }

    it('is a hit, and the projectile is then removed', () => {
      const { p, playerStart, proj } = setup();
      expect(resolveProjectileHit(p, playerStart, [proj], DT, cs)).toBe(proj);
      expect(p.alive).toBe(false);
      expect(removeOutsideProjectiles([proj], ARENA)).toEqual([]);
    });

    it('was missed by the old order (remove, then check)', () => {
      const { p, playerStart, proj } = setup();
      const kept = removeOutsideProjectiles([proj], ARENA);
      expect(resolveProjectileHit(p, playerStart, kept, DT, cs)).toBeNull();
      expect(p.alive).toBe(true);
    });
  });

  it('a near miss at the landing spot is safe', () => {
    expect(frame(new Player(C), new Projectile({ x: 790, y: 420.5 }, { x: 0, y: 180 }))).toBeNull();
  });
});
