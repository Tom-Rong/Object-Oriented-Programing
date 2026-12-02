import Phaser from 'phaser';
import { ARENA } from './core/config';
import { GameScene } from './game/scenes/GameScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: ARENA.width,
  height: ARENA.height,
  backgroundColor: '#111318',
  scene: [GameScene],
});
