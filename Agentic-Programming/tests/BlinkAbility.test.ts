import { BlinkAbility } from '../src/core/BlinkAbility';

const O = { x: 100, y: 100 };
const NEAR = { x: 200, y: 100 };

describe('BlinkAbility (doc 2.3 Blink details v9, V5)', () => {
  it('starts ready with range 150 and cooldown 3', () => {
    const b = new BlinkAbility();
    expect(b.canBlink()).toBe(true);
    expect(b.remaining).toBe(0);
    expect(b.range).toBe(150);
    expect(b.cooldown).toBe(3);
  });

  it.each([[1], [99.5], [150]])('lands exactly on a cursor %d px away', (d) => {
    expect(new BlinkAbility().use(O, { x: 100 + d, y: 100 })).toEqual({ x: 100 + d, y: 100 });
  });

  it.each([[150.001], [151], [5000]])('goes exactly 150 px toward a cursor %d px away', (d) => {
    expect(new BlinkAbility().use(O, { x: 100 + d, y: 100 })).toEqual({ x: 250, y: 100 });
  });

  it('keeps the direction on a diagonal', () => {
    const end = new BlinkAbility().use(O, { x: 100 - 300, y: 100 + 400 })!;
    expect(end.x).toBeCloseTo(10, 9);
    expect(end.y).toBeCloseTo(220, 9);
  });

  it('use starts the cooldown; a use on cooldown returns null and does not restart it', () => {
    const b = new BlinkAbility();
    b.use(O, NEAR);
    expect(b.canBlink()).toBe(false);
    expect(b.remaining).toBe(3);
    b.update(1);
    expect(b.use(O, NEAR)).toBeNull();
    expect(b.remaining).toBe(2);
  });

  it.each([[100, 100], [NaN, 5], [Infinity, 5]])('cursor (%d, %d): null, no cooldown used', (x, y) => {
    const b = new BlinkAbility();
    expect(b.use(O, { x, y })).toBeNull();
    expect(b.canBlink()).toBe(true);
    expect(b.remaining).toBe(0);
  });

  it.each([[0.05, 60], [0.1, 30], [0.3, 10], [1 / 60, 180], [1 / 144, 432]])(
    'summed dt %d: not ready one frame early, ready after %d frames', (dt, frames) => {
      const b = new BlinkAbility();
      b.use(O, NEAR);
      for (let i = 0; i < frames - 1; i++) b.update(dt);
      expect(b.canBlink()).toBe(false);
      b.update(dt);
      expect(b.canBlink()).toBe(true);
      expect(b.remaining).toBe(0);
    });

  it.each([[1e-8, false], [5e-10, true], [0, true]])('%d s short of the cooldown: ready = %s', (short, ready) => {
    const b = new BlinkAbility();
    b.use(O, NEAR);
    b.update(3 - short);
    expect(b.canBlink()).toBe(ready);
  });

  it.each([0, -1, NaN])('update(%d) changes nothing', (dt) => {
    const b = new BlinkAbility();
    b.use(O, NEAR);
    b.update(dt);
    expect(b.remaining).toBe(3);
  });

  it('remaining never goes negative', () => {
    const b = new BlinkAbility();
    b.use(O, NEAR);
    b.update(99);
    expect(b.remaining).toBe(0);
  });
});
