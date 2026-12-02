import Phaser from 'phaser';
import type { Player } from '../core/Player';

/** Doc 3.2: draws the entities as shapes. Feature 2: the player only. */
export class Renderer {
  private readonly graphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
  }

  draw(player: Player): void {
    const g = this.graphics;
    g.clear();
    const target = player.getTarget();
    if (target) {
      g.lineStyle(1, 0x5fd38d, 0.6);
      g.strokeCircle(target.x, target.y, 4);
    }
    g.fillStyle(0x4fc3f7, 1);
    g.fillCircle(player.position.x, player.position.y, player.radius);
    g.lineStyle(2, 0xffffff, 0.9);
    g.strokeCircle(player.position.x, player.position.y, player.radius);
  }
}
