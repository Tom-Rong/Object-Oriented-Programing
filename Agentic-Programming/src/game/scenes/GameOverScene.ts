import Phaser from 'phaser';
import { ARENA } from '../../core/config';
import { formatTime } from '../../core/format';
import { PointerState } from '../PointerState';

/** Result of the finished run, passed by GameScene. */
export interface GameOverData {
  time: number;
  high: number;
  newHigh: boolean;
}

/**
 * Doc 2.3 "Screens (v10)": dimmed overlay above the paused GameScene that shows the result.
 * It takes no input (restart is deferred); PointerState only keeps the page-wide flags correct.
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
  }

  private addLine(y: number, size: number, text: string, color = '#ffffff'): void {
    this.add.text(ARENA.width / 2, y, text, {
      fontFamily: 'sans-serif',
      fontSize: `${size}px`,
      color,
    }).setOrigin(0.5);
  }
}
