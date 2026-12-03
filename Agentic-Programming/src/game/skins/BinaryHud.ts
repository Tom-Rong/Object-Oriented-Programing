import type Phaser from 'phaser';
import { drawDigit, IMAGE_SCALE, makeTexture } from './binaryArt';
import { BINARY_FONT, BINARY_GREEN } from './binaryText';
import { HudTexts } from './HudTexts';
import type { IHudView } from './ISkin';
import { BAR, HUD_ALPHA, HUD_DEPTH } from './layout';

/** Digits in the blink bar. */
const DIGITS = 20;
const STEP = BAR.width / DIGITS;
const ZEROS = 'binary:bar-0';
const ONES = 'binary:bar-1';

/** The HUD of the Binary skin: green monospace text, and a blink bar of 0s that become 1s as it fills. */
export class BinaryHud implements IHudView {
  private readonly texts: HudTexts;
  private readonly zeros: Phaser.GameObjects.Image;
  private readonly ones: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.texts = new HudTexts(scene, BINARY_FONT, BINARY_GREEN);
    this.zeros = addBar(scene, ZEROS, false, '#2c9c5c');
    this.ones = addBar(scene, ONES, true, '#b8ffd2');
  }

  /** Both bars lie on top of each other; each shows only its own part. */
  draw(time: string, best: string, blink: string, filled: number): void {
    this.texts.draw(time, best, blink);
    const { width, height } = this.ones.frame;
    const split = (Math.floor(filled * DIGITS + 1e-9) / DIGITS) * width;
    this.ones.setCrop(0, 0, split, height);
    this.zeros.setCrop(split, 0, width - split, height);
  }

  setHintVisible(visible: boolean): void {
    this.texts.setHintVisible(visible);
  }

  destroy(): void {
    this.texts.destroy();
    this.zeros.destroy();
    this.ones.destroy();
  }
}

function addBar(scene: Phaser.Scene, key: string, one: boolean, color: string): Phaser.GameObjects.Image {
  makeTexture(scene, key, BAR.width, BAR.height, (ctx) => {
    for (let i = 0; i < DIGITS; i++) {
      drawDigit(ctx, one, (i + 0.5) * STEP - BAR.width / 2, 0, BAR.height, color, 1.8);
    }
  });
  return scene.add.image(BAR.x, BAR.y, key).setOrigin(0).setScale(IMAGE_SCALE).setDepth(HUD_DEPTH).setAlpha(HUD_ALPHA);
}
