import Phaser from 'phaser';
import { ARENA, PLAYER } from '../../core/config';
import { Player } from '../../core/Player';
import { InputHandler } from '../InputHandler';
import { Renderer } from '../Renderer';

/** Wires core objects to Phaser. Feature 2: player + right-click movement (doc 3.5 steps 1, 2, 7). */
export class GameScene extends Phaser.Scene {
  private player!: Player;
  private inputHandler!: InputHandler;
  private entityRenderer!: Renderer;

  constructor() {
    super('GameScene');
  }

  create(): void {
    this.add.rectangle(ARENA.width / 2, ARENA.height / 2, ARENA.width, ARENA.height, 0x1b1f2a)
      .setStrokeStyle(2, 0x3a4256);

    this.player = new Player({ x: PLAYER.start.x, y: PLAYER.start.y }, ARENA);
    this.inputHandler = new InputHandler(this, { move: (p) => this.player.setTarget(p) });
    this.entityRenderer = new Renderer(this);
    this.entityRenderer.draw(this.player);
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.inputHandler.update();
    this.player.update(dt);
    this.entityRenderer.draw(this.player);
  }
}
