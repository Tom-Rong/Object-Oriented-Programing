import { capFrameDt } from '../src/core/frameTime';

describe('capFrameDt (doc 3.5 step 0, 2.3 frame time cap v6)', () => {
  it('converts ms to seconds below the cap', () => {
    expect(capFrameDt(16)).toBeCloseTo(0.016, 12);
    expect(capFrameDt(50)).toBe(0.05);
  });
  it('caps long frames at 0.05 s', () => {
    expect(capFrameDt(51)).toBe(0.05);
    expect(capFrameDt(5000)).toBe(0.05);
    expect(capFrameDt(Infinity)).toBe(0.05);
  });
  it('returns 0 for zero, negative or NaN deltas', () => {
    expect(capFrameDt(0)).toBe(0);
    expect(capFrameDt(-10)).toBe(0);
    expect(capFrameDt(NaN)).toBe(0);
  });
});
