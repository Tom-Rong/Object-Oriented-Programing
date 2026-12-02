import Phaser from 'phaser';
import { ARENA } from './core/config';
import { GameScene } from './game/scenes/GameScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: ARENA.width,
  height: ARENA.height,
  backgroundColor: '#111318',
  // Doc 2.2/2.3 (v3): scale the 1280x800 canvas down to fit the window, keep aspect ratio, centered.
  // Never scaled above 1280x800 (max); on larger windows it stays that size, centered.
  // Game/world coordinates stay 1280x800; Phaser maps pointer.worldX/worldY through the scale.
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    max: { width: ARENA.width, height: ARENA.height },
  },
  scene: [GameScene],
});
