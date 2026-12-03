import type Phaser from 'phaser';
import { ARENA } from '../../core/config';
import { bit, drawDigit, makeTexture, noise } from './binaryArt';

const COLUMN = 20;
const ROW = 20;
const COLOR = '60, 220, 130';
/** Opacity of the digits (doc 2.9: at most 15%). */
const MIN_ALPHA = 0.04;
const MAX_ALPHA = 0.13;
/** Drift of each layer in px/s. Every column belongs to one layer. */
const LAYERS = [9, 15, 23] as const;

/** Doc 2.9: a near-black arena with faint columns of drifting 0s and 1s. */
export class BinaryBackground {
  private readonly floor: Phaser.GameObjects.Rectangle;
  /** Two copies per layer, one above the other, so the scrolling never shows a gap. */
  private readonly layers: Phaser.GameObjects.Image[][] = [];

  constructor(scene: Phaser.Scene) {
    const { width, height } = ARENA;
    this.floor = scene.add.rectangle(width / 2, height / 2, width, height, 0x040906).setStrokeStyle(2, 0x1f6b43);
    LAYERS.forEach((_speed, layer) => {
      const key = `binary:rain-${layer}`;
      makeRain(scene, key, layer);
      this.layers.push([0, 1].map(() => scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(width, height)));
    });
  }

  /** @param seconds any steadily growing time; only used for the drift. */
  draw(seconds: number): void {
    for (let i = 0; i < LAYERS.length; i++) {
      const y = (seconds * LAYERS[i]) % ARENA.height;
      this.layers[i][0].setY(y);
      this.layers[i][1].setY(y - ARENA.height);
    }
  }

  destroy(): void {
    this.floor.destroy();
    for (const image of this.layers.flat()) image.destroy();
  }
}

function makeRain(scene: Phaser.Scene, key: string, layer: number): void {
  const { width, height } = ARENA;
  makeTexture(scene, key, width, height, (ctx) => {
    for (let column = 0; column * COLUMN < width; column++) {
      if (Math.floor(noise(column + 0.5) * LAYERS.length) !== layer) continue;
      for (let row = 0; row * ROW < height; row++) {
        const seed = column * 100 + row;
        // Runs of digits that get brighter downward, with gaps between them.
        const phase = (row / 13 + noise(column)) % 1;
        if (phase < 0.25) continue;
        const alpha = MIN_ALPHA + (MAX_ALPHA - MIN_ALPHA) * phase * (0.6 + 0.4 * noise(seed + 0.3));
        drawDigit(ctx, bit(seed), (column + 0.5) * COLUMN - width / 2, (row + 0.5) * ROW - height / 2,
          12, `rgba(${COLOR}, ${alpha})`, 1.6);
      }
    }
  });
}
