import { Projectile } from './Projectile';
import { Lance } from './projectiles/Lance';
import { Wave } from './projectiles/Wave';
import type { Vec2 } from './interfaces';
import { BOLT, LANCE, PROJECTILE, WAVE } from './config';

/** One launchable type: its speed factor, its size for the start position, and how to build it (doc 2.8). */
export interface ProjectileType {
  readonly speed: number;
  /** Center to farthest point; equals the built projectile's `reach`. */
  readonly reach: number;
  /** How far the shape, when flying along `direction`, reaches from its center along `normal` (unit vectors). */
  readonly extentAlong: (direction: Vec2, normal: Vec2) => number;
  readonly build: (position: Vec2, velocity: Vec2) => Projectile;
}

/** The types built so far (doc section 5 items 8-10). */
export const LAUNCHABLE_TYPES: readonly ProjectileType[] = [
  { speed: BOLT.speed, reach: PROJECTILE.radius, extentAlong: () => PROJECTILE.radius, build: (p, v) => new Projectile(p, v) },
  { speed: LANCE.speed, reach: LANCE.length / 2, extentAlong: Lance.extentAlong, build: (p, v) => new Lance(p, v) },
  { speed: WAVE.speed, reach: WAVE.length / 2, extentAlong: Wave.extentAlong, build: (p, v) => new Wave(p, v) },
];

/** Doc 3.2 (v12): picks a projectile type at random (equal chances) and creates it. */
export class ProjectileFactory {
  constructor(private readonly types: readonly ProjectileType[] = LAUNCHABLE_TYPES) {
    if (types.length === 0) throw new Error('ProjectileFactory needs at least one type');
  }

  /** Uses one `rng` value. Values outside [0, 1) pick the first or last type; NaN picks the first. */
  pick(rng: () => number): ProjectileType {
    const index = Math.floor(rng() * this.types.length);
    return this.types[index > 0 ? Math.min(index, this.types.length - 1) : 0];
  }

  /** `direction` is a unit vector; `speed` is the speed (px/s) of a 1.0x projectile. */
  create(type: ProjectileType, position: Vec2, direction: Vec2, speed: number): Projectile {
    const v = speed * type.speed;
    return type.build(position, { x: direction.x * v, y: direction.y * v });
  }
}
