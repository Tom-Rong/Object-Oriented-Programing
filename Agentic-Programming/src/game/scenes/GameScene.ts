import Phaser from 'phaser';
import { ARENA, PLAYER, PROJECTILE } from '../../core/config';
import { DifficultyManager } from '../../core/DifficultyManager';
import { Player } from '../../core/Player';
import { StunWall } from '../../core/StunWall';
import { WallSpawner } from '../../core/WallSpawner';
import { Projectile } from '../../core/Projectile';
import { Spawner } from '../../core/Spawner';
import { CollisionSystem } from '../../core/CollisionSystem';
import { resolveWallStun } from '../../core/wallStun';
import { moveProjectiles, removeOutsideProjectiles, resolveProjectileHit } from '../../core/projectileSteps';
import { capFrameDt } from '../../core/frameTime';
import { InputHandler } from '../InputHandler';
import { Renderer } from '../Renderer';
import { DebugTools } from '../DebugTools';

/**
 * Wires core objects to Phaser and runs the frame order of doc 3.5 (steps 0-7).
 * Feature 4: projectiles, swept hit check, and the interim game over (until item 7):
 * the run stops, "Game over: click to restart" is shown, and a left click restarts this scene.
 * Feature 5 (v8): `elapsed` (sum of capped dt, reset on restart) drives DifficultyManager in
 * step 4; a projectile's speed is fixed at spawn. Dev builds only: DebugTools (FPS, P burst).
 *
 * Feature 6 (v9): Space blinks (teleports) in step 1; the step 6 sweep starts after the blink.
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
  private difficulty!: DifficultyManager;
  private debugTools: DebugTools | null = null;
  private elapsed = 0;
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
    this.elapsed = 0;
    this.difficulty = new DifficultyManager();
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
      blink: (cursor) => {
        if (!this.gameOver) this.player.blink(cursor);
      },
    });
    this.entityRenderer = new Renderer(this);
    this.entityRenderer.draw(this.player, this.walls, this.projectiles);
    // Dev builds only (doc 3.2, V14). The old instance's text and key listener die with the
    // previous scene run, so restart creates exactly one.
    this.debugTools = import.meta.env.DEV ? new DebugTools(this) : null;
  }

  update(_time: number, delta: number): void {
    this.debugTools?.update(delta / 1000); // FPS counter uses real frame time, also after game over
    if (this.gameOver) return;

    // 0. Frame time cap (50 ms).
    const dt = capFrameDt(delta);

    // 1. Input: move target, then blink. The swept check in step 6 starts from after the blink.
    this.inputHandler.update();
    const playerStart = { x: this.player.position.x, y: this.player.position.y };

    // 2. Stun and blink timers, movement, clamp.
    this.player.update(dt);

    // 3. Player vs walls that are armed and not spent -> stun if not stunned/immune, then mark the wall spent.
    resolveWallStun(this.player, this.walls, this.collision);

    // 4. Difficulty from elapsed run time, then projectile spawning; owed spawns are caught up
    //    (bounded by the Spawner's 1 ms guard). Speed is fixed at spawn: existing projectiles keep theirs.
    this.elapsed += dt;
    const interval = this.difficulty.spawnInterval(this.elapsed);
    const speed = PROJECTILE.baseSpeed * this.difficulty.speedMultiplier(this.elapsed);
    let due = this.spawner.update(dt, interval);
    while (due) {
      this.projectiles.push(this.spawner.spawn(this.player.position, speed, this.rng));
      due = this.spawner.update(0, interval);
    }
    //    Dev builds only: a pending P burst (100 per press) through the normal Spawner.spawn.
    const burst = this.debugTools?.takeBurst() ?? 0;
    for (let i = 0; i < burst; i++) {
      this.projectiles.push(this.spawner.spawn(this.player.position, speed, this.rng));
    }
    //    Wall spawning (ring centered on the player, no rng), wall lifetime, remove expired walls (F5).
    if (this.wallSpawner.update(dt)) {
      const wall = this.wallSpawner.spawn(this.player.position, this.walls);
      if (wall) this.walls.push(wall);
    }
    for (const wall of this.walls) wall.update(dt);
    this.walls = this.walls.filter((w) => !w.isExpired());

    // 5. Move projectiles (nothing is removed yet).
    moveProjectiles(this.projectiles, dt);

    // 6. Swept player vs projectiles (F3). Lethal even while stunned or immune.
    if (resolveProjectileHit(this.player, playerStart, this.projectiles, dt, this.collision)) {
      this.endRun();
    }
    //    Then (hit or not) remove projectiles outside the arena + 20 px (F5).
    this.projectiles = removeOutsideProjectiles(this.projectiles, ARENA);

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
