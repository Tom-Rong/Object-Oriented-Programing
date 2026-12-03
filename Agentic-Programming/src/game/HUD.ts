import type Phaser from 'phaser';
import { BLINK } from '../core/config';
import { formatCooldown, formatTime } from '../core/format';
import type { IHudView, ISkin } from './skins/ISkin';
import type { SkinManager } from './skins/SkinManager';
import { SkinnedView } from './skins/SkinnedView';

/**
 * Doc 3.2 / 2.3 "HUD (v10)": draws the time, the high score, and the blink cooldown through the active skin.
 * The bottom-left corner stays free for the dev FPS counter.
 */
export class HUD {
  private readonly view: SkinnedView<IHudView>;
  private time = 0;
  private high = 0;
  private blinkRemaining = 0;
  private hintVisible = true;

  constructor(scene: Phaser.Scene, skins: SkinManager<ISkin>) {
    this.view = new SkinnedView(scene, skins, (skin) => skin.createHud(scene), () => this.redraw());
  }

  /** All values in seconds. */
  draw(time: number, high: number, blinkRemaining: number): void {
    this.time = time;
    this.high = high;
    this.blinkRemaining = blinkRemaining;
    this.redraw();
  }

  /** At game over: the overlay shows its own, brighter hint. */
  hideHint(): void {
    this.hintVisible = false;
    this.redraw();
  }

  private redraw(): void {
    const { blinkRemaining } = this;
    this.view.current.setHintVisible(this.hintVisible);
    this.view.current.draw(
      `Time ${formatTime(this.time)}`,
      `Best ${formatTime(this.high)}`,
      blinkRemaining > 0 ? formatCooldown(blinkRemaining) : 'Blink ready',
      1 - blinkRemaining / BLINK.cooldown,
    );
  }
}
