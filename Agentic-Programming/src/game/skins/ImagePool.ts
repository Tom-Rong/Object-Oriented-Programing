import type Phaser from 'phaser';

/**
 * Reusable images on one depth. Each frame: `begin`, one `show` per thing to draw, `end` (hides the rest).
 * A new image is made only when more are needed at once than ever before.
 */
export class ImagePool {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private used = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly depth: number, private readonly scale: number) {}

  begin(): void {
    this.used = 0;
  }

  show(texture: string, x: number, y: number, rotation = 0, alpha = 1): void {
    let image = this.images[this.used];
    if (!image) {
      image = this.scene.add.image(0, 0, texture).setDepth(this.depth).setScale(this.scale);
      this.images.push(image);
    }
    this.used++;
    image.setTexture(texture).setPosition(x, y).setRotation(rotation).setAlpha(alpha).setVisible(true);
  }

  end(): void {
    for (let i = this.used; i < this.images.length; i++) this.images[i].setVisible(false);
  }

  destroy(): void {
    for (const image of this.images) image.destroy();
  }
}
