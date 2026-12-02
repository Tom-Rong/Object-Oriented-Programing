import { resolveWallStun } from '../src/core/wallStun';
import { Player } from '../src/core/Player';
import { StunWall } from '../src/core/StunWall';
import { CollisionSystem } from '../src/core/CollisionSystem';
import { WALL } from '../src/core/config';

const cs = new CollisionSystem();

// Ring at (640, 400): r 150 to the band middle, band 8 (146..154). Player r 14 touches the band
// when its center is 132..168 px from the ring center (doc 2.4 v7).
const C = { x: 640, y: 400 };

/** A fresh (arming) ring. */
const freshRing = (c = C, lifetime?: number) => new StunWall(c, undefined, undefined, lifetime);

/** A ring whose 0.3 s warning is over (armed). */
const ringAt = (c = C, lifetime?: number) => {
  const w = freshRing(c, lifetime);
  w.update(WALL.armTime);
  return w;
};

describe('resolveWallStun (doc 3.5 step 3; ring touch rule and arming, doc 2.4 v7)', () => {
  it('returns null and changes nothing when the player is in the open inside', () => {
    const p = new Player({ x: 700, y: 400 }); // 60 px from the center
    const wall = ringAt();
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(p.isStunned()).toBe(false);
    expect(wall.spent).toBe(false);
  });

  it('returns null at the exact ring center', () => {
    const p = new Player({ ...C });
    const wall = ringAt(p.position);
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(wall.spent).toBe(false);
  });

  it('returns null with no walls', () => {
    expect(resolveWallStun(new Player(), [], cs)).toBeNull();
  });

  it('touching the band from inside stuns and spends the wall; position unchanged', () => {
    const p = new Player({ x: 772, y: 400 }); // 132 px: touching from inside
    p.setTarget({ x: 900, y: 400 });
    const wall = ringAt();
    expect(resolveWallStun(p, [wall], cs)).toBe(wall);
    expect(p.isStunned()).toBe(true);
    expect(p.getTarget()).toBeNull();
    expect(p.position).toEqual({ x: 772, y: 400 });
    expect(wall.spent).toBe(true);
  });

  it('touching the band from outside stuns too', () => {
    const p = new Player({ x: 640, y: 568 }); // 168 px below: touching from outside
    const wall = ringAt();
    expect(resolveWallStun(p, [wall], cs)).toBe(wall);
    expect(p.isStunned()).toBe(true);
  });

  it('just outside the touch range (18.01 px from the band middle) does not stun', () => {
    expect(resolveWallStun(new Player({ x: 640 + 131.99, y: 400 }), [ringAt()], cs)).toBeNull();
    expect(resolveWallStun(new Player({ x: 640 - 168.01, y: 400 }), [ringAt()], cs)).toBeNull();
  });

  describe('arming warning (doc 2.4 v7: first 0.3 s cannot stun)', () => {
    it('a fresh ring does not stun or get spent even when the player is on the band', () => {
      const p = new Player({ x: 790, y: 400 }); // on the band middle
      const wall = freshRing();
      expect(wall.isArmed()).toBe(false);
      expect(resolveWallStun(p, [wall], cs)).toBeNull();
      expect(p.isStunned()).toBe(false);
      expect(wall.spent).toBe(false);
    });

    it('no stun at 0.29 s; stun right after arming, exactly at 0.3 s', () => {
      const p = new Player({ x: 790, y: 400 });
      const wall = freshRing();
      wall.update(0.29);
      expect(resolveWallStun(p, [wall], cs)).toBeNull();
      wall.update(0.01);
      expect(wall.isArmed()).toBe(true);
      expect(resolveWallStun(p, [wall], cs)).toBe(wall);
      expect(p.isStunned()).toBe(true);
      expect(wall.spent).toBe(true);
    });

    it('boundary: exactly 0.3 s in one step is armed and stuns', () => {
      const p = new Player({ x: 772, y: 400 });
      const wall = freshRing();
      wall.update(0.3);
      expect(resolveWallStun(p, [wall], cs)).toBe(wall);
    });

    it('touching every frame at 60 fps: no stun during the warning, stun on the first armed frame', () => {
      const p = new Player({ x: 790, y: 400 });
      const wall = freshRing();
      let stunFrame = -1;
      for (let i = 1; i <= 30 && stunFrame < 0; i++) {
        wall.update(1 / 60);
        if (resolveWallStun(p, [wall], cs)) stunFrame = i;
        if (!wall.isArmed()) expect(p.isStunned()).toBe(false);
      }
      expect(stunFrame).toBeGreaterThanOrEqual(18); // 18 / 60 = 0.3 s
      expect(stunFrame).toBeLessThanOrEqual(19); // float sums may land one frame later
    });

    it('an arming ring is skipped in favour of an armed one touching the player', () => {
      const p = new Player({ x: 790, y: 400 });
      const arming = freshRing();
      const armed = ringAt({ x: 650, y: 400 }); // player 140 px away: touching
      expect(resolveWallStun(p, [arming, armed], cs)).toBe(armed);
      expect(arming.spent).toBe(false);
    });
  });

  it('a spent wall is ignored even when the player can be stunned', () => {
    const p = new Player({ x: 790, y: 400 }); // on the band
    const wall = ringAt();
    wall.markSpent();
    expect(p.canBeStunned()).toBe(true);
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(p.isStunned()).toBe(false);
  });

  it('skips a spent wall and uses an unspent one also touching the player', () => {
    const p = new Player({ x: 790, y: 400 });
    const spent = ringAt();
    spent.markSpent();
    const fresh = ringAt({ x: 650, y: 400 }); // player 140 px away: touching
    expect(resolveWallStun(p, [spent, fresh], cs)).toBe(fresh);
    expect(fresh.spent).toBe(true);
    expect(p.isStunned()).toBe(true);
  });

  it('only one wall is spent per stun when two unspent walls touch', () => {
    const p = new Player({ x: 790, y: 400 });
    const a = ringAt();
    const b = ringAt({ x: 650, y: 400 });
    expect(resolveWallStun(p, [a, b], cs)).toBe(a);
    expect(a.spent).toBe(true);
    expect(b.spent).toBe(false);
  });

  it('does not stun or spend a wall while the player is stunned', () => {
    const p = new Player({ x: 790, y: 400 });
    p.applyStun(ringAt());
    const wall = ringAt();
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(wall.spent).toBe(false);
  });

  it('does not stun or spend a wall while the player is immune (F4)', () => {
    const p = new Player({ x: 790, y: 400 });
    p.applyStun(ringAt());
    p.update(1.0);
    expect(p.isImmune()).toBe(true);
    const wall = ringAt();
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(wall.spent).toBe(false);
    p.update(1.5);
    expect(p.canBeStunned()).toBe(true);
    expect(resolveWallStun(p, [wall], cs)).toBe(wall); // the unspent wall can still stun later
    expect(wall.spent).toBe(true);
  });

  it('the same wall stuns once: after immunity it is ignored', () => {
    const p = new Player({ x: 790, y: 400 });
    const wall = ringAt(C, 1000);
    expect(resolveWallStun(p, [wall], cs)).toBe(wall);
    p.update(2.6);
    expect(p.canBeStunned()).toBe(true);
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(p.isStunned()).toBe(false);
  });
});
