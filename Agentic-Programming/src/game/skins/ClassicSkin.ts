import type Phaser from 'phaser';
import { ClassicArena } from './ClassicArena';
import { ClassicHud } from './ClassicHud';
import { GameOverPanel } from './GameOverPanel';
import type { GameOverLines, IArenaView, IGameOverView, IHudView, ISkin } from './ISkin';

/** Doc 2.9: the original look. */
export class ClassicSkin implements ISkin {
  readonly id = 'classic';

  createArena(scene: Phaser.Scene): IArenaView {
    return new ClassicArena(scene);
  }

  createHud(scene: Phaser.Scene): IHudView {
    return new ClassicHud(scene);
  }

  createGameOver(scene: Phaser.Scene, lines: GameOverLines): IGameOverView {
    return new GameOverPanel(scene, lines, {
      fontFamily: 'sans-serif',
      text: '#ffffff',
      highlight: '#ffd54f',
      button: 0x1e6f9f,
      buttonHover: 0x2f95cf,
      buttonEdge: 0xffffff,
      buttonText: '#ffffff',
    });
  }
}
