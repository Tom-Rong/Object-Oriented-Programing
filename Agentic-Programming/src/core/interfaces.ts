/** Capability interfaces from DEVELOPMENT_DOC.md section 3.1 (Interface Segregation). */
import type { Projectile } from './Projectile';

export interface Vec2 { x: number; y: number; }

export type Bounds =
  | { kind: 'circle'; x: number; y: number; r: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number }
  | { kind: 'ring'; x: number; y: number; r: number; thickness: number } // v7: r = middle of the band
  | { kind: 'capsule'; ax: number; ay: number; bx: number; by: number; r: number }; // v12: segment a-b, radius r

export interface IUpdatable { update(dt: number): void; }          // dt in seconds
export interface ICollidable { getBounds(): Bounds; }
export interface IMovable { setTarget(p: Vec2): void; stop(): void; }
export interface ILethal { readonly lethal: true; }                // touching it ends the game
export interface IStunning { readonly stunDuration: number; }      // seconds
export interface IStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; } // v10
export interface IRetargeting { retarget(playerPos: Vec2): void; } // v12: Seeker star only
export interface ISplitting { takeChildren(playerPos: Vec2): Projectile[]; } // Splitter only (playerPos added in v19)
