import Phaser from 'phaser';
import { ARENA, GAME_OVER } from '../../core/config';
import { formatTime } from '../../core/format';
import { PointerState } from '../PointerState';

/** Result of the finished run, passed by GameScene. */
export interface GameOverData {
  time: number;
  high: number;
  newHigh: boolean;
}

const BUTTON = { y: 580, width: 220, height: 64, color: 0x1e6f9f, hoverColor: 0x2f95cf, edge: 0xffffff } as const;

/**
 * Doc 2.3 "Screens (v10)": dimmed overlay above the paused GameScene that shows the result
 * and a Restart button (v11). PointerState keeps the page-wide pointer flags correct meanwhile.
 */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  create(data: GameOverData): void {
    PointerState.attach(this);

    this.add.rectangle(ARENA.width / 2, ARENA.height / 2, ARENA.width, ARENA.height, 0x000000, 0.6);
    this.addLine(280, 64, 'Game over');
    this.addLine(380, 32, `Time ${formatTime(data.time)}`);
    this.addLine(430, 32, `Best ${formatTime(data.high)}`);
    if (data.newHigh) this.addLine(490, 32, 'New high score!', '#ffd54f');
    this.addRestartButton();
  }

  /** A left press on the button starts a new run, once, and not in the first 0.3 s of the screen. */
  private addRestartButton(): void {
    const { y, width, height, color, hoverColor, edge } = BUTTON;
    const button = this.add.rectangle(ARENA.width / 2, y, width, height, color)
      .setStrokeStyle(2, edge)
      .setInteractive({ useHandCursor: true });
    this.addLine(y, 32, 'Restart');
    this.input.setPollAlways(); // highlights the button even if the mouse was already there and is still

    button.on(Phaser.Input.Events.POINTER_OVER, () => button.setFillStyle(hoverColor));
    button.on(Phaser.Input.Events.POINTER_OUT, () => button.setFillStyle(color));

    const openedAt = performance.now();
    let restarted = false;
    button.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (restarted || !PointerState.isLeftPress(this, pointer)) return;
      if (performance.now() - openedAt < GAME_OVER.ignorePresses * 1000) return;
      restarted = true; // a second press before the scenes change must not restart again
      this.scene.start('GameScene'); // stops this overlay (which resets the cursor), then restarts GameScene
    });
  }

  private addLine(y: number, size: number, text: string, color = '#ffffff'): void {
    this.add.text(ARENA.width / 2, y, text, {
      fontFamily: 'sans-serif',
      fontSize: `${size}px`,
      color,
    }).setOrigin(0.5);
  }
}
