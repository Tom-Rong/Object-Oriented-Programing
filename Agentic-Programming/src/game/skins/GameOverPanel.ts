import type Phaser from 'phaser';
import { ARENA } from '../../core/config';
import { addSkinHint } from './HudTexts';
import type { GameOverLines, IGameOverView } from './ISkin';
import { BUTTON } from './layout';

/** What a skin chooses about the game over screen. */
export interface GameOverStyle {
  readonly fontFamily: string;
  readonly text: string;
  readonly highlight: string;
  readonly button: number;
  readonly buttonHover: number;
  readonly buttonEdge: number;
  /** Text on the button (also while hovered). */
  readonly buttonText: string;
}

/** Doc 2.3 Screens: the dimmed overlay, the result and the Restart button, in a skin's style. */
export class GameOverPanel implements IGameOverView {
  private readonly parts: Phaser.GameObjects.GameObject[] = [];
  private readonly button: Phaser.GameObjects.Rectangle;

  constructor(private readonly scene: Phaser.Scene, lines: GameOverLines, private readonly style: GameOverStyle) {
    const { width, height } = ARENA;
    this.parts.push(scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6));
    this.addLine(280, 64, 'Game over');
    this.addLine(380, 32, lines.time);
    this.addLine(430, 32, lines.best);
    if (lines.newHigh) this.addLine(490, 32, 'New high score!', style.highlight);
    this.button = scene.add.rectangle(BUTTON.x, BUTTON.y, BUTTON.width, BUTTON.height, style.button)
      .setStrokeStyle(2, style.buttonEdge);
    this.parts.push(this.button);
    this.addLine(BUTTON.y, 32, 'Restart', style.buttonText);
    this.parts.push(addSkinHint(scene, style.fontFamily, style.text)); // bright, above the overlay (doc 2.9)
  }

  setHover(hover: boolean): void {
    this.button.setFillStyle(hover ? this.style.buttonHover : this.style.button);
  }

  destroy(): void {
    for (const part of this.parts) part.destroy();
  }

  private addLine(y: number, size: number, text: string, color = this.style.text): void {
    this.parts.push(this.scene.add.text(ARENA.width / 2, y, text, {
      fontFamily: this.style.fontFamily,
      fontSize: `${size}px`,
      color,
    }).setOrigin(0.5));
  }
}
