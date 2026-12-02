import { ARENA } from '../src/core/config';

describe('config', () => {
  it('arena is 960x640 (doc 2.3)', () => {
    expect(ARENA.width).toBe(960);
    expect(ARENA.height).toBe(640);
  });
});
