import Phaser from 'phaser';
import { ARENA } from '../../core/config';

/** Empty arena for now. Features are wired in by later backlog items (doc section 5). */
export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  create(): void {
    this.add.rectangle(ARENA.width / 2, ARENA.height / 2, ARENA.width, ARENA.height, 0x1b1f2a)
      .setStrokeStyle(2, 0x3a4256);
    this.add.text(ARENA.width / 2, ARENA.height / 2, 'Dodge Arena — setup OK', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#8fa1c7',
    }).setOrigin(0.5);
  }
}
