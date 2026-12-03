import type Phaser from 'phaser';
import type { Player } from '../../core/Player';
import type { Projectile } from '../../core/Projectile';
import type { StunWall } from '../../core/StunWall';
import { IMAGE_SCALE } from './binaryArt';
import { BinaryBackground } from './BinaryBackground';
import { makePlayerTextures, showPlayer } from './binaryPlayer';
import { makeProjectileTextures, showProjectile } from './binaryProjectiles';
import { makeRingTextures, showRing } from './binaryRing';
import { ImagePool } from './ImagePool';
import type { IArenaView } from './ISkin';

/** The arena of the Binary skin: pre-painted pictures made of 0s and 1s. */
export class BinaryArena implements IArenaView {
  private readonly background: BinaryBackground;
  // Depths 1 to 3: projectiles on top, so they are never hidden; all below the HUD.
  private readonly rings: ImagePool;
  private readonly player: ImagePool;
  private readonly shots: ImagePool;

  constructor(private readonly scene: Phaser.Scene) {
    makeRingTextures(scene);
    makePlayerTextures(scene);
    makeProjectileTextures(scene);
    this.background = new BinaryBackground(scene);
    this.rings = new ImagePool(scene, 1, IMAGE_SCALE);
    this.player = new ImagePool(scene, 2, IMAGE_SCALE);
    this.shots = new ImagePool(scene, 3, IMAGE_SCALE);
  }

  draw(player: Player, walls: readonly StunWall[], projectiles: readonly Projectile[]): void {
    this.background.draw(this.scene.game.loop.time / 1000);
    this.rings.begin();
    for (const wall of walls) showRing(this.rings, wall);
    this.rings.end();
    this.player.begin();
    showPlayer(this.player, player);
    this.player.end();
    this.shots.begin();
    for (const p of projectiles) showProjectile(this.shots, p);
    this.shots.end();
  }

  destroy(): void {
    for (const part of [this.background, this.rings, this.player, this.shots]) part.destroy();
  }
}
