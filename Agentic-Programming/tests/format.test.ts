import { formatCooldown, formatTime } from '../src/core/format';

/** Sums `n` frames of `dt`, like the score does. */
function sum(n: number, dt: number): number {
  let t = 0;
  for (let i = 0; i < n; i++) t += dt;
  return t;
}

describe('formatTime: rounds down to 1 decimal (doc 3.2)', () => {
  it.each([
    [0, '0.0'], [0.05, '0.0'], [0.0999, '0.0'], [0.1, '0.1'], [0.3, '0.3'], [12.3, '12.3'],
    [12.39, '12.3'], [12.999, '12.9'], [59.95, '59.9'], [100, '100.0'], [1234.56, '1234.5'],
  ])('%s -> %s', (seconds, text) => {
    expect(formatTime(seconds)).toBe(text);
  });

  it('every tenth up to 1000 s shows itself', () => {
    for (let i = 0; i <= 10000; i++) expect(formatTime(i / 10)).toBe((i / 10).toFixed(1));
  });

  it('float sums show the exact tenth', () => {
    for (let i = 1; i <= 2000; i++) expect(formatTime(sum(i, 0.1))).toBe((i / 10).toFixed(1));
    for (let i = 2; i <= 2000; i += 2) expect(formatTime(sum(i, 0.05))).toBe((i / 20).toFixed(1));
    for (let i = 6; i <= 3600; i += 6) expect(formatTime(sum(i, 1 / 60))).toBe((i / 60).toFixed(1));
  });

  it.each([-1, -0, Number.NaN])('%s -> 0.0', (seconds) => {
    expect(formatTime(seconds)).toBe('0.0');
  });
});

describe('formatCooldown: rounds up to 1 decimal (doc 3.2)', () => {
  it.each([
    [3, '3.0'], [2.999, '3.0'], [2.91, '3.0'], [2.9, '2.9'], [0.3, '0.3'], [0.1, '0.1'],
    [0.01, '0.1'], [0, '0.0'],
  ])('%s -> %s', (seconds, text) => {
    expect(formatCooldown(seconds)).toBe(text);
  });

  it('every tenth up to 3 s shows itself, also as a float countdown from 3', () => {
    let left = 3;
    for (let i = 30; i >= 0; i--) {
      expect(formatCooldown(i / 10)).toBe((i / 10).toFixed(1));
      expect(formatCooldown(left)).toBe((i / 10).toFixed(1));
      left -= 0.1;
    }
  });

  it('a float sum just above a tenth shows that tenth', () => {
    expect(0.1 + 0.2).toBeGreaterThan(0.3);
    expect(formatCooldown(0.1 + 0.2)).toBe('0.3');
  });

  it.each([1e-10, -1, Number.NaN])('%s -> 0.0', (seconds) => {
    expect(formatCooldown(seconds)).toBe('0.0');
  });
});
