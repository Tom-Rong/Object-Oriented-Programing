import { Entity } from '../src/core/Entity';

class TestEntity extends Entity {
  constructor(x: number, y: number) { super({ x, y }); }
}

describe('Entity (doc 3.2)', () => {
  it('holds a position', () => {
    const e = new TestEntity(3, 4);
    expect(e.position).toEqual({ x: 3, y: 4 });
  });

  it('gives every instance a unique id', () => {
    const ids = new Set(Array.from({ length: 50 }, () => new TestEntity(0, 0).id));
    expect(ids.size).toBe(50);
  });

  it('copies the given position instead of aliasing it', () => {
    const p = { x: 1, y: 1 };
    const e = new TestEntity(p.x, p.y);
    p.x = 99;
    expect(e.position.x).toBe(1);
  });
});
