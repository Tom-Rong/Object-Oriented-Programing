import Phaser from 'phaser';
import { GAME_OVER } from '../../core/config';
import { formatTime } from '../../core/format';
import { PointerState } from '../PointerState';
import type { IGameOverView, ISkin } from '../skins/ISkin';
import { BUTTON } from '../skins/layout';
import type { SkinManager } from '../skins/SkinManager';
import { SkinnedView } from '../skins/SkinnedView';

/** Result of the finished run, passed by GameScene. */
export interface GameOverData {
  time: number;
  high: number;
  newHigh: boolean;
}

/**
 * Doc 2.3 "Screens (v10)": dimmed overlay above the paused GameScene that shows the result
 * and a Restart button (v11), drawn by the active skin. PointerState keeps the page-wide pointer
 * flags correct meanwhile.
 */
export class GameOverScene extends Phaser.Scene {
  constructor(private readonly skins: SkinManager<ISkin>) {
    super('GameOverScene');
  }

  create(data: GameOverData): void {
    PointerState.attach(this);

    const lines = {
      time: `Time ${formatTime(data.time)}`,
      best: `Best ${formatTime(data.high)}`,
      newHigh: data.newHigh,
    };
    let hovered = false;
    const view: SkinnedView<IGameOverView> = new SkinnedView(this, this.skins,
      (skin) => skin.createGameOver(this, lines), () => view.current.setHover(hovered));
    this.addRestartButton((hover) => {
      hovered = hover;
      view.current.setHover(hover);
    });
  }

  /**
   * A left press on the button starts a new run, once, and not in the first 0.3 s of the screen.
   * The button that reacts is an invisible zone; the skin only draws it, so a skin switch never affects it.
   */
  private addRestartButton(setHover: (hover: boolean) => void): void {
    const button = this.add.zone(BUTTON.x, BUTTON.y, BUTTON.width, BUTTON.height)
      .setInteractive({ useHandCursor: true });
    this.input.setPollAlways(); // highlights the button even if the mouse was already there and is still

    button.on(Phaser.Input.Events.POINTER_OVER, () => setHover(true));
    button.on(Phaser.Input.Events.POINTER_OUT, () => setHover(false));

    const openedAt = performance.now();
    let restarted = false;
    button.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (restarted || !PointerState.isLeftPress(this, pointer)) return;
      if (performance.now() - openedAt < GAME_OVER.ignorePresses * 1000) return;
      restarted = true; // a second press before the scenes change must not restart again
      this.scene.start('GameScene'); // stops this overlay (which resets the cursor), then restarts GameScene
    });
  }
}
