import Phaser from 'phaser';
import type { Player } from '../core/Player';
import type { StunWall } from '../core/StunWall';

const COLORS = {
  target: 0x5fd38d,
  player: 0x4fc3f7,
  playerStunned: 0xffd54f,
  wall: 0xb388ff,
  wallEdge: 0xede7f6,
  wallSpent: 0x6b6f7a,
  wallSpentEdge: 0x9a9ea8,
} as const;

/** Doc 3.2: draws the entities as shapes. Feature 3: stun walls and the player (with stun feedback). */
export class Renderer {
  private readonly graphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
  }

  draw(player: Player, walls: readonly StunWall[] = []): void {
    const g = this.graphics;
    g.clear();
    for (const wall of walls) this.drawWall(wall);
    this.drawPlayer(player);
  }

  private drawWall(wall: StunWall): void {
    const g = this.graphics;
    const b = wall.getBounds();
    // Fade out over the last second of the wall's lifetime.
    const alpha = Math.min(1, 0.35 + wall.remaining);
    // Spent walls (doc 2.4 v5) are drawn grey and dim so the player can tell they are harmless.
    const fill = wall.spent ? COLORS.wallSpent : COLORS.wall;
    const edge = wall.spent ? COLORS.wallSpentEdge : COLORS.wallEdge;
    const strength = wall.spent ? 0.45 : 0.85;
    g.fillStyle(fill, strength * alpha);
    g.fillRect(b.x, b.y, b.w, b.h);
    g.lineStyle(wall.spent ? 1 : 2, edge, alpha);
    g.strokeRect(b.x, b.y, b.w, b.h);
  }

  private drawPlayer(player: Player): void {
    const g = this.graphics;
    const { x, y } = player.position;
    const target = player.getTarget();
    if (target) {
      g.lineStyle(1, COLORS.target, 0.6);
      g.strokeCircle(target.x, target.y, 4);
    }
    if (player.isStunned()) {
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
