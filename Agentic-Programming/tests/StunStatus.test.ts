import { StunStatus } from '../src/core/StunStatus';
import { STUN } from '../src/core/config';

function run(s: StunStatus, seconds: number, dt = 1 / 60): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) s.update(dt);
}

describe('StunStatus (doc 2.3, V6)', () => {
  it('starts neither stunned nor immune; immunity defaults to 1.5 s', () => {
    const s = new StunStatus();
    expect(s.isStunned()).toBe(false);
    expect(s.isImmune()).toBe(false);
    expect(s.immunityDuration).toBe(1.5);
  });

  it('a 1.0 s stun lasts 1.0 s, then 1.5 s of immunity, then neither', () => {
    const s = new StunStatus();
    expect(s.stun(STUN.duration)).toBe(true);
    expect(s.isStunned()).toBe(true);
    expect(s.isImmune()).toBe(false);
    s.update(0.5); s.update(0.25);
    expect(s.isStunned()).toBe(true);
    s.update(0.25);
    expect(s.isStunned()).toBe(false);
    expect(s.isImmune()).toBe(true);
    s.update(1.0); s.update(0.25);
    expect(s.isImmune()).toBe(true);
    s.update(0.25);
    expect(s.isImmune()).toBe(false);
    expect(s.isStunned()).toBe(false);
  });

  it('matches the timings with 60 fps frames', () => {
    const s = new StunStatus();
    s.stun(1.0);
    run(s, 0.95);
    expect(s.isStunned()).toBe(true);
    run(s, 0.1); // t = 1.05
    expect(s.isStunned()).toBe(false);
    expect(s.isImmune()).toBe(true);
    run(s, 1.4); // t = 2.45
    expect(s.isImmune()).toBe(true);
    run(s, 0.1); // t = 2.55
    expect(s.isImmune()).toBe(false);
  });

  it('carries time left over after the stun into the immunity', () => {
    const s = new StunStatus();
    s.stun(1.0);
    s.update(1.25); // stun over, 0.25 s of immunity used
    expect(s.isImmune()).toBe(true);
    s.update(1.2);
    expect(s.isImmune()).toBe(true);
    s.update(0.1);
    expect(s.isImmune()).toBe(false);
  });

  it('a big frame can pass the whole stun and immunity', () => {
    const s = new StunStatus();
    s.stun(1.0);
    s.update(3);
    expect(s.isStunned()).toBe(false);
    expect(s.isImmune()).toBe(false);
  });

  it('refuses a new stun while stunned (the timer is not reset)', () => {
    const s = new StunStatus();
    s.stun(1.0);
    s.update(0.75);
    expect(s.stun(1.0)).toBe(false);
    s.update(0.25);
    expect(s.isStunned()).toBe(false);
  });

  it('refuses a new stun while immune (no stun-lock, F4)', () => {
    const s = new StunStatus();
    s.stun(1.0);
    s.update(1.0);
    expect(s.stun(1.0)).toBe(false);
    s.update(1.25);
    expect(s.stun(1.0)).toBe(false);
    expect(s.isStunned()).toBe(false);
    s.update(0.25);
    expect(s.stun(1.0)).toBe(true);
    expect(s.isStunned()).toBe(true);
  });

  it('ignores zero durations and non-positive dt', () => {
    const s = new StunStatus();
    expect(s.stun(0)).toBe(false);
    expect(s.isStunned()).toBe(false);
    s.stun(1);
    s.update(0);
    s.update(-5);
    expect(s.isStunned()).toBe(true);
  });

  it('supports a custom immunity duration', () => {
    const s = new StunStatus(0.5);
    s.stun(1);
    s.update(1);
    expect(s.isImmune()).toBe(true);
    s.update(0.5);
    expect(s.isImmune()).toBe(false);
  });
});
