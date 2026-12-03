import Phaser from 'phaser';
import { ARENA, BLINK } from '../core/config';
import { formatCooldown, formatTime } from '../core/format';

const MARGIN = 16;
const BAR = { width: 200, height: 12 } as const;
const COLORS = { text: '#ffffff', barBack: 0x2a3040, barFill: 0x4fc3f7, barEdge: 0x9fb3c8 } as const;
/** Above the entities (depth 0), below DebugTools (depth 20). */
const DEPTH = 10;
/** Opacity of all HUD parts (doc 2.3 HUD), so projectiles underneath stay visible. */
const HUD_ALPHA = 0.5;

/**
 * Doc 3.2 / 2.3 "HUD (v10)": draws the time, the high score, and the blink cooldown along the bottom.
 * The bottom-left corner stays free for the dev FPS counter.
 */
export class HUD {
  private readonly timeText: Phaser.GameObjects.Text;
  private readonly bestText: Phaser.GameObjects.Text;
  private readonly blinkText: Phaser.GameObjects.Text;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly barTop = ARENA.height - MARGIN - BAR.height;

  constructor(scene: Phaser.Scene) {
    const center = ARENA.width / 2;
    this.timeText = this.addText(scene, center, this.barTop - 28, 28).setOrigin(0.5, 1);
    this.blinkText = this.addText(scene, center, this.barTop - 4, 18).setOrigin(0.5, 1);
    this.bestText = this.addText(scene, ARENA.width - MARGIN, ARENA.height - MARGIN, 28).setOrigin(1, 1);
    this.bar = scene.add.graphics().setDepth(DEPTH);
  }

  /** All values in seconds. */
  draw(time: number, high: number, blinkRemaining: number): void {
    this.timeText.setText(`Time ${formatTime(time)}`);
    this.bestText.setText(`Best ${formatTime(high)}`);
    this.blinkText.setText(blinkRemaining > 0 ? formatCooldown(blinkRemaining) : 'Blink ready');

    const filled = 1 - blinkRemaining / BLINK.cooldown;
    this.drawBar((ARENA.width - BAR.width) / 2, this.barTop, Math.round(BAR.width * filled));
  }

  /** Fill, background and frame sit side by side: overlapping parts would add up and look solid. */
  private drawBar(x: number, y: number, fillWidth: number): void {
    const { width, height } = BAR;
    const g = this.bar;
    g.clear();
    g.fillStyle(COLORS.barFill, HUD_ALPHA).fillRect(x, y, fillWidth, height);
    g.fillStyle(COLORS.barBack, HUD_ALPHA).fillRect(x + fillWidth, y, width - fillWidth, height);
    g.fillStyle(COLORS.barEdge, HUD_ALPHA);
    g.fillRect(x - 1, y - 1, width + 2, 1); // top
    g.fillRect(x - 1, y + height, width + 2, 1); // bottom
    g.fillRect(x - 1, y, 1, height); // left
    g.fillRect(x + width, y, 1, height); // right
  }

  private addText(scene: Phaser.Scene, x: number, y: number, size: number): Phaser.GameObjects.Text {
    return scene.add.text(x, y, '', {
      fontFamily: 'sans-serif',
      fontSize: `${size}px`,
      color: COLORS.text,
    }).setDepth(DEPTH).setAlpha(HUD_ALPHA);
  }
}
