import type { Vec2 } from './interfaces';

/** Doc 3.2: holds a unique `id` and a `position`. */
export abstract class Entity {
  private static nextId = 1;

  readonly id: number;
  position: Vec2;

  protected constructor(position: Vec2) {
    this.id = Entity.nextId++;
    this.position = { x: position.x, y: position.y };
  }
}
