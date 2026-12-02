import { StunWall } from '../src/core/StunWall';
import { Hazard } from '../src/core/Hazard';
import { Entity } from '../src/core/Entity';
import { WALL, STUN } from '../src/core/config';

function run(w: StunWall, seconds: number, dt = 1 / 60): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) w.update(dt);
}

describe('StunWall (doc 2.3, 2.4)', () => {
  it('is a Hazard and an Entity with a unique id', () => {
    const a = new StunWall({ x: 100, y: 100 });
    const b = new StunWall({ x: 200, y: 100 });
    expect(a).toBeInstanceOf(Hazard);
    expect(a).toBeInstanceOf(Entity);
    expect(a.id).not.toBe(b.id);
  });

  it('is a 32x32 square centered on its position, stuns 1.0 s, lives 4.0 s (v5)', () => {
    const w = new StunWall({ x: 100, y: 200 });
    expect(w.w).toBe(32);
    expect(w.h).toBe(32);
    expect(w.w).toBe(WALL.size);
    expect(w.stunDuration).toBe(1.0);
    expect(w.stunDuration).toBe(STUN.duration);
    expect(w.remaining).toBe(4.0);
    expect(WALL.lifetime).toBe(4.0);
    expect(w.position).toEqual({ x: 100, y: 200 });
    expect(w.getBounds()).toEqual({ kind: 'rect', x: 84, y: 184, w: 32, h: 32 });
  });

  it('copies the center (does not alias the caller object)', () => {
    const c = { x: 10, y: 20 };
    const w = new StunWall(c);
    c.x = 999;
    expect(w.position.x).toBe(10);
  });

  describe('V7 lifetime (F5, v5: 4.0 s)', () => {
    it('is not expired before 4 s and is expired after 4 s', () => {
      const w = new StunWall({ x: 100, y: 100 });
      run(w, 3.9);
      expect(w.isExpired()).toBe(false);
      expect(w.remaining).toBeCloseTo(0.1, 6);
      run(w, 0.2);
      expect(w.isExpired()).toBe(true);
    });

    it('expires exactly at 4.0 s with exact steps', () => {
      const w = new StunWall({ x: 100, y: 100 });
      for (let i = 0; i < 7; i++) w.update(0.5);
      expect(w.isExpired()).toBe(false);
      w.update(0.5);
      expect(w.isExpired()).toBe(true);
      expect(w.remaining).toBe(0);
    });

    it('is alive at 3.99 s and expired at 4.01 s (well before the old 8 s)', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.update(3.99);
      expect(w.isExpired()).toBe(false);
      w.update(0.02);
      expect(w.isExpired()).toBe(true);
    });

    it('remaining never goes below 0 and ignores non-positive dt', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.update(0);
      w.update(-1);
      expect(w.remaining).toBe(4);
      w.update(100);
      expect(w.remaining).toBe(0);
    });
  });

  describe('spent (doc 2.4 v5: once per wall)', () => {
    it('is not spent at spawn', () => {
      expect(new StunWall({ x: 100, y: 100 }).spent).toBe(false);
    });

    it('markSpent sets spent; calling it again keeps it spent', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.markSpent();
      expect(w.spent).toBe(true);
      w.markSpent();
      expect(w.spent).toBe(true);
    });

    it('spent is per wall: marking one does not affect another', () => {
      const a = new StunWall({ x: 100, y: 100 });
      const b = new StunWall({ x: 200, y: 100 });
      a.markSpent();
      expect(b.spent).toBe(false);
    });

    it('a spent wall still counts down and expires at 4 s, with unchanged bounds', () => {
      const w = new StunWall({ x: 100, y: 200 });
      w.update(1);
      w.markSpent();
      expect(w.isExpired()).toBe(false);
      expect(w.getBounds()).toEqual({ kind: 'rect', x: 84, y: 184, w: 32, h: 32 });
      w.update(3);
      expect(w.isExpired()).toBe(true);
      expect(w.spent).toBe(true);
    });

    it('expiring does not make a wall spent', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.update(4);
      expect(w.spent).toBe(false);
    });

    it('spent cannot be assigned from outside (read-only getter)', () => {
      const w = new StunWall({ x: 100, y: 100 });
      expect(() => { (w as unknown as { spent: boolean }).spent = true; }).toThrow();
      expect(w.spent).toBe(false);
    });
  });
});
