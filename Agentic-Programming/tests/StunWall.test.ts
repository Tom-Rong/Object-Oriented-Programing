import { StunWall } from '../src/core/StunWall';
import { Hazard } from '../src/core/Hazard';
import { Entity } from '../src/core/Entity';
import { WALL, STUN } from '../src/core/config';

function run(w: StunWall, seconds: number, dt = 1 / 60): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) w.update(dt);
}

describe('StunWall (doc 2.3, 2.4 v7 ring)', () => {
  it('is a Hazard and an Entity with a unique id', () => {
    const a = new StunWall({ x: 100, y: 100 });
    const b = new StunWall({ x: 200, y: 100 });
    expect(a).toBeInstanceOf(Hazard);
    expect(a).toBeInstanceOf(Entity);
    expect(a.id).not.toBe(b.id);
  });

  it('is a ring centered on its position: radius 150, band 8; stuns 1.0 s, lives 4.0 s (v7)', () => {
    const w = new StunWall({ x: 100, y: 200 });
    expect(w.radius).toBe(150);
    expect(w.thickness).toBe(8);
    expect(w.radius).toBe(WALL.ringRadius);
    expect(w.thickness).toBe(WALL.thickness);
    expect(w.stunDuration).toBe(1.0);
    expect(w.stunDuration).toBe(STUN.duration);
    expect(w.remaining).toBe(4.0);
    expect(WALL.lifetime).toBe(4.0);
    expect(w.position).toEqual({ x: 100, y: 200 });
    expect(w.getBounds()).toEqual({ kind: 'ring', x: 100, y: 200, r: 150, thickness: 8 });
  });

  it('radius, thickness, lifetime and stunDuration are configurable', () => {
    const w = new StunWall({ x: 0, y: 0 }, 50, 20, 2, 0.5, 1);
    expect(w.getBounds()).toEqual({ kind: 'ring', x: 0, y: 0, r: 50, thickness: 20 });
    expect(w.armTime).toBe(1);
    expect(w.remaining).toBe(2);
    expect(w.stunDuration).toBe(0.5);
  });

  it('getBounds returns a fresh object each call (callers cannot move the ring)', () => {
    const w = new StunWall({ x: 100, y: 200 });
    const b = w.getBounds();
    b.x = 999;
    expect(w.getBounds().x).toBe(100);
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
      expect(w.getBounds()).toEqual({ kind: 'ring', x: 100, y: 200, r: 150, thickness: 8 });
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

  describe('arming warning (doc 2.4 v7: 0.3 s, counts toward the lifetime)', () => {
    it('defaults to WALL.armTime = 0.3 s; not armed at spawn, age 0', () => {
      const w = new StunWall({ x: 100, y: 100 });
      expect(w.armTime).toBe(0.3);
      expect(w.armTime).toBe(WALL.armTime);
      expect(w.age).toBe(0);
      expect(w.isArmed()).toBe(false);
    });

    it('not armed at 0.29 s, armed exactly at 0.3 s (one step) and after', () => {
      const a = new StunWall({ x: 100, y: 100 });
      a.update(0.29);
      expect(a.isArmed()).toBe(false);
      const b = new StunWall({ x: 100, y: 100 });
      b.update(0.3);
      expect(b.age).toBe(0.3);
      expect(b.isArmed()).toBe(true);
      b.update(1);
      expect(b.isArmed()).toBe(true);
    });

    it('not armed after 17 frames at 60 fps (0.283 s), armed after 19 (0.317 s)', () => {
      const w = new StunWall({ x: 100, y: 100 });
      for (let i = 0; i < 17; i++) w.update(1 / 60);
      expect(w.isArmed()).toBe(false);
      w.update(1 / 60);
      w.update(1 / 60);
      expect(w.isArmed()).toBe(true);
    });

    it('the warning counts toward the 4.0 s lifetime: armed for the last 3.7 s', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.update(0.3);
      expect(w.isArmed()).toBe(true);
      expect(w.remaining).toBeCloseTo(3.7, 9);
      w.update(3.7);
      expect(w.isExpired()).toBe(true);
    });

    it('ignores non-positive dt for the age too', () => {
      const w = new StunWall({ x: 100, y: 100 });
      w.update(0);
      w.update(-5);
      expect(w.age).toBe(0);
      expect(w.isArmed()).toBe(false);
    });

    it('armTime 0 means armed from spawn; spent does not depend on arming', () => {
      const w = new StunWall({ x: 0, y: 0 }, undefined, undefined, undefined, undefined, 0);
      expect(w.isArmed()).toBe(true);
      expect(w.spent).toBe(false);
    });

    it('age cannot be assigned from outside (read-only getter)', () => {
      const w = new StunWall({ x: 100, y: 100 });
      expect(() => { (w as unknown as { age: number }).age = 5; }).toThrow();
      expect(w.age).toBe(0);
    });
  });
});
