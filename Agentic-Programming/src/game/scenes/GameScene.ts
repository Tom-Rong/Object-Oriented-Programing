import Phaser from 'phaser';
import { ARENA, PLAYER, PROJECTILE } from '../../core/config';
import { Player } from '../../core/Player';
import { StunWall } from '../../core/StunWall';
import { WallSpawner } from '../../core/WallSpawner';
import { Projectile } from '../../core/Projectile';
import { Spawner } from '../../core/Spawner';
import { CollisionSystem } from '../../core/CollisionSystem';
import { resolveWallStun } from '../../core/wallStun';
import { resolveProjectileHit, updateProjectiles } from '../../core/projectileSteps';
import { capFrameDt } from '../../core/frameTime';
import { InputHandler } from '../InputHandler';
import { Renderer } from '../Renderer';

/**
 * Wires core objects to Phaser and runs the frame order of doc 3.5 (steps 0-7).
 * Feature 4: projectiles, swept hit check, and the interim game over (until item 7):
 * the run stops, "Game over: click to restart" is shown, and a left click restarts this scene.
 * Base spawn interval and speed only (no DifficultyManager until item 5).
 *
 * Restart uses `scene.restart()`: create() rebuilds every core object. Phaser's InputPlugin
 * removes all its listeners on scene shutdown, so listeners are never duplicated.
 */
export class GameScene extends Phaser.Scene {
  private player!: Player;
  private walls: StunWall[] = [];
  private projectiles: Projectile[] = [];
  private wallSpawner!: WallSpawner;
  private spawner!: Spawner;
  private collision!: CollisionSystem;
  private inputHandler!: InputHandler;
  private entityRenderer!: Renderer;
  private gameOver = false;
  private readonly rng: () => number = Math.random;

  constructor() {
    super('GameScene');
  }

  create(): void {
    this.add.rectangle(ARENA.width / 2, ARENA.height / 2, ARENA.width, ARENA.height, 0x1b1f2a)
      .setStrokeStyle(2, 0x3a4256);

    // Every run starts from a clean state (fields are not re-initialized by scene.restart()).
    this.gameOver = false;
    this.player = new Player({ x: PLAYER.start.x, y: PLAYER.start.y }, ARENA);
    this.walls = [];
    this.projectiles = [];
    this.wallSpawner = new WallSpawner();
    this.spawner = new Spawner(ARENA);
    this.collision = new CollisionSystem();
    // Movement input is ignored while stunned (doc 2.1); Player.setTarget also guards this.
    this.inputHandler = new InputHandler(this, {
      move: (p) => {
        if (!this.gameOver && !this.player.isStunned()) this.player.setTarget(p);
      },
    });
    this.entityRenderer = new Renderer(this);
    this.entityRenderer.draw(this.player, this.walls, this.projectiles);
  }

  update(_time: number, delta: number): void {
    if (this.gameOver) return;

    // 0. Frame time cap (50 ms).
    const dt = capFrameDt(delta);
    const playerStart = { x: this.player.position.x, y: this.player.position.y };

    // 1. Input.
    this.inputHandler.update();

    // 2. Stun timers, movement, clamp.
    this.player.update(dt);

    // 3. Player vs walls that are armed and not spent -> stun if not stunned/immune, then mark the wall spent.
    resolveWallStun(this.player, this.walls, this.collision);

    // 4. Projectile spawning (base interval and speed until item 5); owed spawns are caught up.
    let due = this.spawner.update(dt, PROJECTILE.baseInterval);
    while (due) {
      this.projectiles.push(this.spawner.spawn(this.player.position, PROJECTILE.baseSpeed, this.rng));
      due = this.spawner.update(0, PROJECTILE.baseInterval);
    }
    //    Wall spawning (ring centered on the player, no rng), wall lifetime, remove expired walls (F5).
    if (this.wallSpawner.update(dt)) {
      const wall = this.wallSpawner.spawn(this.player.position, this.walls);
      if (wall) this.walls.push(wall);
    }
    for (const wall of this.walls) wall.update(dt);
    this.walls = this.walls.filter((w) => !w.isExpired());

    // 5. Move projectiles; remove the ones outside the arena + 20 px (F5).
    this.projectiles = updateProjectiles(this.projectiles, dt, ARENA);

    // 6. Swept player vs projectiles (F3). Lethal even while stunned or immune.
    if (resolveProjectileHit(this.player, playerStart, this.projectiles, dt, this.collision)) {
      this.endRun();
    }

    // 7. Draw (score/HUD arrive with item 7).
    this.entityRenderer.draw(this.player, this.walls, this.projectiles);
  }

  /** Interim game over (doc 3.5 step 6, until item 7): stop the run, show text, left click restarts. */
  private endRun(): void {
    this.gameOver = true;
    this.player.stop();
    this.add.text(ARENA.width / 2, ARENA.height / 2, 'Game over: click to restart', {
      fontFamily: 'sans-serif',
      fontSize: '36px',
      color: '#ffffff',
      backgroundColor: '#000000aa',
      padding: { x: 16, y: 10 },
    }).setOrigin(0.5).setDepth(10);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.leftButtonDown()) this.scene.restart();
    });
  }
}
