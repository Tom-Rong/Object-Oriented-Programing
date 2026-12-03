import type Phaser from 'phaser';
import { HudTexts } from './HudTexts';
import type { IHudView } from './ISkin';
import { BAR, HUD_ALPHA, HUD_DEPTH } from './layout';

const COLORS = { text: '#ffffff', barBack: 0x2a3040, barFill: 0x4fc3f7, barEdge: 0x9fb3c8 } as const;

/** The HUD of the Classic skin: white text and a filling bar. */
export class ClassicHud implements IHudView {
  private readonly texts: HudTexts;
  private readonly bar: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.texts = new HudTexts(scene, 'sans-serif', COLORS.text);
    this.bar = scene.add.graphics().setDepth(HUD_DEPTH);
  }

  draw(time: string, best: string, blink: string, filled: number): void {
    this.texts.draw(time, best, blink);
    this.drawBar(Math.round(BAR.width * filled));
  }

  setHintVisible(visible: boolean): void {
    this.texts.setHintVisible(visible);
  }

  destroy(): void {
    this.texts.destroy();
    this.bar.destroy();
  }

  /** Fill, background and frame sit side by side: overlapping parts would add up and look solid. */
  private drawBar(fillWidth: number): void {
    const { x, y, width, height } = BAR;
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
}
