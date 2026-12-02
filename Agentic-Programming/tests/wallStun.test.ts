import { resolveWallStun } from '../src/core/wallStun';
import { Player } from '../src/core/Player';
import { StunWall } from '../src/core/StunWall';
import { CollisionSystem } from '../src/core/CollisionSystem';

const cs = new CollisionSystem();

// Wall at (700, 400) spans x 684..716, y 384..416. Player radius 14.
describe('resolveWallStun (doc 3.5 step 3, v5)', () => {
  it('returns null and changes nothing when no wall touches the player', () => {
    const p = new Player({ x: 600, y: 400 });
    const wall = new StunWall({ x: 700, y: 400 });
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(p.isStunned()).toBe(false);
    expect(wall.spent).toBe(false);
  });

  it('returns null with no walls', () => {
    expect(resolveWallStun(new Player(), [], cs)).toBeNull();
  });

  it('a touching, unspent wall stuns the player and becomes spent; position unchanged', () => {
    const p = new Player({ x: 670, y: 400 }); // touching the left face
    p.setTarget({ x: 900, y: 400 });
    const wall = new StunWall({ x: 700, y: 400 });
    expect(resolveWallStun(p, [wall], cs)).toBe(wall);
    expect(p.isStunned()).toBe(true);
    expect(p.getTarget()).toBeNull();
    expect(p.position).toEqual({ x: 670, y: 400 });
    expect(wall.spent).toBe(true);
  });

  it('a spent wall is ignored even when the player can be stunned', () => {
    const p = new Player({ x: 700, y: 400 });
    const wall = new StunWall({ x: 700, y: 400 });
    wall.markSpent();
    expect(p.canBeStunned()).toBe(true);
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(p.isStunned()).toBe(false);
  });

  it('skips a spent wall and uses an unspent one also touching the player', () => {
    const p = new Player({ x: 700, y: 400 });
    const spent = new StunWall({ x: 700, y: 400 });
    spent.markSpent();
    const fresh = new StunWall({ x: 710, y: 400 });
    expect(resolveWallStun(p, [spent, fresh], cs)).toBe(fresh);
    expect(fresh.spent).toBe(true);
    expect(p.isStunned()).toBe(true);
  });

  it('only one wall is spent per stun when two unspent walls touch', () => {
    const p = new Player({ x: 700, y: 400 });
    const a = new StunWall({ x: 700, y: 400 });
    const b = new StunWall({ x: 710, y: 400 });
    expect(resolveWallStun(p, [a, b], cs)).toBe(a);
    expect(a.spent).toBe(true);
    expect(b.spent).toBe(false);
  });

  it('does not stun or spend a wall while the player is stunned', () => {
    const p = new Player({ x: 700, y: 400 });
    p.applyStun(new StunWall({ x: 700, y: 400 }));
    const wall = new StunWall({ x: 700, y: 400 });
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(wall.spent).toBe(false);
  });

  it('does not stun or spend a wall while the player is immune (F4)', () => {
    const p = new Player({ x: 700, y: 400 });
    p.applyStun(new StunWall({ x: 700, y: 400 }));
    p.update(1.0);
    expect(p.isImmune()).toBe(true);
    const wall = new StunWall({ x: 700, y: 400 });
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(wall.spent).toBe(false);
    p.update(1.5);
    expect(p.canBeStunned()).toBe(true);
    expect(resolveWallStun(p, [wall], cs)).toBe(wall); // the unspent wall can still stun later
    expect(wall.spent).toBe(true);
  });

  it('the same wall stuns once: after immunity it is ignored', () => {
    const p = new Player({ x: 700, y: 400 });
    const wall = new StunWall({ x: 700, y: 400 }, 32, 1000);
    expect(resolveWallStun(p, [wall], cs)).toBe(wall);
    p.update(2.6);
    expect(p.canBeStunned()).toBe(true);
    expect(resolveWallStun(p, [wall], cs)).toBeNull();
    expect(p.isStunned()).toBe(false);
  });
});
