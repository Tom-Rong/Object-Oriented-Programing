import Phaser from 'phaser';
import { ARENA, PLAYER } from '../../core/config';
import { Player } from '../../core/Player';
import { StunWall } from '../../core/StunWall';
import { WallSpawner } from '../../core/WallSpawner';
import { CollisionSystem } from '../../core/CollisionSystem';
import { resolveWallStun } from '../../core/wallStun';
import { InputHandler } from '../InputHandler';
import { Renderer } from '../Renderer';

/**
 * Wires core objects to Phaser. Feature 3: player movement + stun walls
 * (doc 3.5 steps 1, 2, 3, the wall part of 4, and the draw part of 7).
 */
export class GameScene extends Phaser.Scene {
  private player!: Player;
  private walls: StunWall[] = [];
  private wallSpawner!: WallSpawner;
  private collision!: CollisionSystem;
  private inputHandler!: InputHandler;
  private entityRenderer!: Renderer;
  private readonly rng: () => number = Math.random;

  constructor() {
    super('GameScene');
  }

  create(): void {
    this.add.rectangle(ARENA.width / 2, ARENA.height / 2, ARENA.width, ARENA.height, 0x1b1f2a)
      .setStrokeStyle(2, 0x3a4256);

    this.player = new Player({ x: PLAYER.start.x, y: PLAYER.start.y }, ARENA);
    this.walls = [];
    this.wallSpawner = new WallSpawner();
    this.collision = new CollisionSystem();
    // Movement input is ignored while stunned (doc 2.1); Player.setTarget also guards this.
    this.inputHandler = new InputHandler(this, {
      move: (p) => {
        if (!this.player.isStunned()) this.player.setTarget(p);
      },
    });
    this.entityRenderer = new Renderer(this);
    this.entityRenderer.draw(this.player, this.walls);
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;

    // 1. Input.
    this.inputHandler.update();

    // 2. Stun timers, movement, clamp.
    this.player.update(dt);

    // 3. Player vs walls that are not spent -> stun if not stunned/immune, then mark the wall spent.
    resolveWallStun(this.player, this.walls, this.collision);

    // 4. Wall spawning, wall lifetime, remove expired walls (F5).
    if (this.wallSpawner.update(dt)) {
      const wall = this.wallSpawner.spawn(this.player.position, this.walls, ARENA, this.rng);
      if (wall) this.walls.push(wall);
    }
    for (const wall of this.walls) wall.update(dt);
    this.walls = this.walls.filter((w) => !w.isExpired());

    // 7. Draw.
    this.entityRenderer.draw(this.player, this.walls);
  }
}
