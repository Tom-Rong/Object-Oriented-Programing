import type Phaser from 'phaser';
import { BinaryArena } from './BinaryArena';
import { BinaryHud } from './BinaryHud';
import { BINARY_FONT, BINARY_GREEN } from './binaryText';
import { GameOverPanel } from './GameOverPanel';
import type { GameOverLines, IArenaView, IGameOverView, IHudView, ISkin } from './ISkin';

/** Doc 2.9: everything made of 1s and 0s. */
export class BinarySkin implements ISkin {
  readonly id = 'binary';

  createArena(scene: Phaser.Scene): IArenaView {
    return new BinaryArena(scene);
  }

  createHud(scene: Phaser.Scene): IHudView {
    return new BinaryHud(scene);
  }

  createGameOver(scene: Phaser.Scene, lines: GameOverLines): IGameOverView {
    return new GameOverPanel(scene, lines, {
      fontFamily: BINARY_FONT,
      text: BINARY_GREEN,
      highlight: '#f4fff8',
      button: 0x06331c,
      buttonHover: 0x0f6b3a,
      buttonEdge: 0x39ff88,
      buttonText: '#d8ffe6',
    });
  }
}
