import type Phaser from 'phaser';
import type { Player } from '../../core/Player';
import type { StunWall } from '../../core/StunWall';
import type { Projectile } from '../../core/Projectile';
import { ARENA } from '../../core/config';
import { drawProjectile } from './classicProjectiles';
import type { IArenaView } from './ISkin';
import { isRingHidden, ringAlpha } from './layout';

const COLORS = {
  target: 0x5fd38d,
  player: 0x4fc3f7,
  playerStunned: 0xffd54f,
  wall: 0xb388ff,
  wallEdge: 0xede7f6,
  wallSpent: 0x6b6f7a,
  wallSpentEdge: 0x9a9ea8,
  playerDead: 0x8a8f99,
} as const;

/** The arena of the Classic skin: plain shapes. */
export class ClassicArena implements IArenaView {
  private readonly background: Phaser.GameObjects.Rectangle;
  private readonly graphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.background = scene.add.rectangle(ARENA.width / 2, ARENA.height / 2, ARENA.width, ARENA.height, 0x1b1f2a)
      .setStrokeStyle(2, 0x3a4256);
    this.graphics = scene.add.graphics();
  }

  draw(player: Player, walls: readonly StunWall[], projectiles: readonly Projectile[]): void {
    const g = this.graphics;
    g.clear();
    for (const wall of walls) this.drawWall(wall);
    this.drawPlayer(player);
    // Projectiles fly over walls and are drawn on top so they are never hidden.
    for (const p of projectiles) drawProjectile(g, p);
  }

  destroy(): void {
    this.background.destroy();
    this.graphics.destroy();
  }

  private drawWall(wall: StunWall): void {
    const g = this.graphics;
    // Ring cage (doc 2.4 v7): x/y = center, r = middle of the band, thickness = band width.
    const b = wall.getBounds();
    if (isRingHidden(wall)) return;
    const alpha = ringAlpha(wall);
    // Spent walls (doc 2.4 v5) are drawn grey and dim so the player can tell they are harmless.
    const band = wall.spent ? COLORS.wallSpent : COLORS.wall;
    const edge = wall.spent ? COLORS.wallSpentEdge : COLORS.wallEdge;
    const strength = wall.spent ? 0.45 : 0.85;
    const inner = b.r - b.thickness / 2;
    const outer = b.r + b.thickness / 2;
    // Very faint tint of the open inside so the floor stays readable.
    g.fillStyle(band, 0.05 * alpha);
    g.fillCircle(b.x, b.y, inner);
    // The band itself: a stroke of the band width centered on r covers inner..outer.
    g.lineStyle(b.thickness, band, strength * alpha);
    g.strokeCircle(b.x, b.y, b.r);
    // Thin edge lines on both sides of the band.
    g.lineStyle(1, edge, (wall.spent ? 0.5 : 0.9) * alpha);
    g.strokeCircle(b.x, b.y, inner);
    g.strokeCircle(b.x, b.y, outer);
  }

  private drawPlayer(player: Player): void {
    const g = this.graphics;
    const { x, y } = player.position;
    const target = player.getTarget();
    if (target) {
      g.lineStyle(1, COLORS.target, 0.6);
      g.strokeCircle(target.x, target.y, 4);
    }
    if (!player.alive) {
      // Dead (game over): grey body.
      g.fillStyle(COLORS.playerDead, 1);
      g.fillCircle(x, y, player.radius);
    } else if (player.isStunned()) {
      // Stunned: yellow body with an outer ring.
      g.fillStyle(COLORS.playerStunned, 1);
      g.fillCircle(x, y, player.radius);
      g.lineStyle(2, COLORS.playerStunned, 0.8);
      g.strokeCircle(x, y, player.radius + 5);
    } else if (player.isImmune()) {
      // Immune: translucent body (passes over walls).
      g.fillStyle(COLORS.player, 0.4);
      g.fillCircle(x, y, player.radius);
    } else {
      g.fillStyle(COLORS.player, 1);
      g.fillCircle(x, y, player.radius);
    }
    g.lineStyle(2, 0xffffff, 0.9);
    g.strokeCircle(x, y, player.radius);
  }
}
