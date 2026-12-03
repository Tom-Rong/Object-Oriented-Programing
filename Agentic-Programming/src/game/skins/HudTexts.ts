import type Phaser from 'phaser';
import { ARENA } from '../../core/config';
import { BAR, HUD_ALPHA, HUD_DEPTH, HUD_MARGIN } from './layout';

/** The `K: skin` hint in the top right corner, at full opacity. */
export function addSkinHint(scene: Phaser.Scene, fontFamily: string, color: string): Phaser.GameObjects.Text {
  return scene.add.text(ARENA.width - HUD_MARGIN, HUD_MARGIN, 'K: skin', { fontFamily, fontSize: '14px', color })
    .setOrigin(1, 0);
}

/** The HUD texts and the `K: skin` hint, in a skin's font and color. Same places in every skin. */
export class HudTexts {
  private readonly time: Phaser.GameObjects.Text;
  private readonly best: Phaser.GameObjects.Text;
  private readonly blink: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;

  constructor(private readonly scene: Phaser.Scene, private readonly fontFamily: string, private readonly color: string) {
    const center = ARENA.width / 2;
    this.time = this.add(center, BAR.y - 28, 28).setOrigin(0.5, 1);
    this.blink = this.add(center, BAR.y - 4, 18).setOrigin(0.5, 1);
    this.best = this.add(ARENA.width - HUD_MARGIN, ARENA.height - HUD_MARGIN, 28).setOrigin(1, 1);
    this.hint = addSkinHint(scene, fontFamily, color).setDepth(HUD_DEPTH).setAlpha(HUD_ALPHA);
  }

  draw(time: string, best: string, blink: string): void {
    this.time.setText(time);
    this.best.setText(best);
    this.blink.setText(blink);
  }

  setHintVisible(visible: boolean): void {
    this.hint.setVisible(visible);
  }

  destroy(): void {
    for (const text of [this.time, this.best, this.blink, this.hint]) text.destroy();
  }

  private add(x: number, y: number, size: number): Phaser.GameObjects.Text {
    return this.scene.add.text(x, y, '', { fontFamily: this.fontFamily, fontSize: `${size}px`, color: this.color })
      .setDepth(HUD_DEPTH).setAlpha(HUD_ALPHA);
  }
}
