import type Phaser from 'phaser';
import type { Player } from '../core/Player';
import type { StunWall } from '../core/StunWall';
import type { Projectile } from '../core/Projectile';
import type { IArenaView, ISkin } from './skins/ISkin';
import type { SkinManager } from './skins/SkinManager';
import { SkinnedView } from './skins/SkinnedView';

/** Doc 3.2: draws the arena and the entities through the active skin. */
export class Renderer {
  private readonly arena: SkinnedView<IArenaView>;
  private player: Player | null = null;
  private walls: readonly StunWall[] = [];
  private projectiles: readonly Projectile[] = [];

  constructor(scene: Phaser.Scene, skins: SkinManager<ISkin>) {
    this.arena = new SkinnedView(scene, skins, (skin) => skin.createArena(scene), () => this.redraw());
  }

  draw(player: Player, walls: readonly StunWall[], projectiles: readonly Projectile[]): void {
    this.player = player;
    this.walls = walls;
    this.projectiles = projectiles;
    this.redraw();
  }

  private redraw(): void {
    if (this.player) this.arena.current.draw(this.player, this.walls, this.projectiles);
  }
}
