import { Projectile } from './Projectile';
import { Lance } from './projectiles/Lance';
import { Wave } from './projectiles/Wave';
import { Crescent } from './projectiles/Crescent';
import { SeekerStar } from './projectiles/SeekerStar';
import { Splitter } from './projectiles/Splitter';
import type { Vec2 } from './interfaces';
import { BOLT, CRESCENT, LANCE, PROJECTILE, SEEKER, SPLITTER, WAVE } from './config';

/** One launchable type: its speed factor, its size for the start position, and how to build it (doc 2.8). */
export interface ProjectileType {
  readonly speed: number;
  /** Center to farthest point; equals the built projectile's `reach`. */
  readonly reach: number;
  /** How far the shape, when flying along `direction`, reaches from its center along `normal` (unit vectors). */
  readonly extentAlong: (direction: Vec2, normal: Vec2) => number;
  /** `aimPoint` is the point it was aimed at (the Seeker star needs it to find its halfway point). */
  readonly build: (position: Vec2, velocity: Vec2, aimPoint: Vec2) => Projectile;
}

/** The six launchable types (doc 2.8 Picking a type); Shards only come from a Splitter. */
export const LAUNCHABLE_TYPES: readonly ProjectileType[] = [
  { speed: BOLT.speed, reach: PROJECTILE.radius, extentAlong: () => PROJECTILE.radius, build: (p, v) => new Projectile(p, v) },
  { speed: LANCE.speed, reach: LANCE.length / 2, extentAlong: Lance.extentAlong, build: (p, v) => new Lance(p, v) },
  { speed: WAVE.speed, reach: WAVE.length / 2, extentAlong: Wave.extentAlong, build: (p, v) => new Wave(p, v) },
  { speed: CRESCENT.speed, reach: CRESCENT.radius, extentAlong: () => CRESCENT.radius, build: (p, v) => new Crescent(p, v) },
  { speed: SEEKER.speed, reach: SEEKER.radius, extentAlong: () => SEEKER.radius, build: (p, v, aim) => new SeekerStar(p, v, aim) },
  { speed: SPLITTER.speed, reach: SPLITTER.radius, extentAlong: () => SPLITTER.radius, build: (p, v) => new Splitter(p, v) },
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

  /**
   * `direction` is a unit vector; `speed` is the speed (px/s) of a 1.0x projectile. `aimPoint` is the point
   * it is aimed at; without one, a point 1000 px ahead is used.
   */
  create(type: ProjectileType, position: Vec2, direction: Vec2, speed: number, aimPoint?: Vec2): Projectile {
    const v = speed * type.speed;
    const aim = aimPoint ?? { x: position.x + direction.x * 1000, y: position.y + direction.y * 1000 };
    return type.build(position, { x: direction.x * v, y: direction.y * v }, aim);
  }
}
