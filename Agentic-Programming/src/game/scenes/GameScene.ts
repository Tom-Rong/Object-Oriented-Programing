import Phaser from 'phaser';
import { ARENA, PLAYER, PROJECTILE } from '../../core/config';
import { DifficultyManager } from '../../core/DifficultyManager';
import { Player } from '../../core/Player';
import { StunWall } from '../../core/StunWall';
import { WallSpawner } from '../../core/WallSpawner';
import { Projectile } from '../../core/Projectile';
import { ProjectileFactory } from '../../core/ProjectileFactory';
import { Spawner } from '../../core/Spawner';
import { CollisionSystem } from '../../core/CollisionSystem';
import { resolveWallStun } from '../../core/wallStun';
import {
  moveProjectiles, removeOutsideProjectiles, resolveProjectileHit, retargetProjectiles, splitProjectiles,
} from '../../core/projectileSteps';
import { capFrameDt } from '../../core/frameTime';
import { ScoreManager } from '../../core/ScoreManager';
import { BrowserStorage } from '../BrowserStorage';
import { HUD } from '../HUD';
import { InputHandler } from '../InputHandler';
import { PointerState } from '../PointerState';
import { Renderer } from '../Renderer';
import { DebugTools } from '../DebugTools';
import type { ISkin } from '../skins/ISkin';
import type { SkinManager } from '../skins/SkinManager';
import type { GameOverData } from './GameOverScene';

/**
 * Wires core objects to Phaser and runs the frame order of doc 3.5 (steps 0-7).
 * A projectile hit ends the run: the score is committed, this scene is paused (it stays visible)
 * and GameOverScene opens above it (doc 2.3 Screens). Its Restart button starts this scene again:
 * create() rebuilds all run state, and Phaser removes the old input listeners on shutdown.
 * Dev builds only: DebugTools (FPS counter, P burst).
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
  private hud!: HUD;
  private score!: ScoreManager;
  /** High score of this page session: kept for a later run even if saving it failed (doc 2.3). */
  private sessionHigh = 0;
  private readonly rng: () => number = Math.random;

  constructor(private readonly skins: SkinManager<ISkin>) {
    super('GameScene');
  }

  create(): void {
    // Every run starts from a clean state (fields are not re-initialized by a scene restart).
    this.score = new ScoreManager(new BrowserStorage(), this.sessionHigh);
    this.difficulty = new DifficultyManager();
    this.player = new Player({ x: PLAYER.start.x, y: PLAYER.start.y }, ARENA);
    this.walls = [];
    this.projectiles = [];
    this.wallSpawner = new WallSpawner();
    this.spawner = new Spawner(ARENA, new ProjectileFactory());
    this.collision = new CollisionSystem();
    // Attached before InputHandler, which reads it.
    PointerState.attach(this);
    // Movement input is ignored while stunned (doc 2.1); Player.setTarget also guards this.
    this.inputHandler = new InputHandler(this, {
      move: (p) => {
        if (this.player.alive && !this.player.isStunned()) this.player.setTarget(p);
      },
      blink: (cursor) => {
        this.player.blink(cursor); // ignored while stunned or dead
      },
    });
    this.entityRenderer = new Renderer(this, this.skins);
    this.hud = new HUD(this, this.skins);
    this.draw();
    // Dev builds only (doc 3.2, V14). The old instance's text and key listener die with the
    // previous scene run, so restart creates exactly one.
    this.debugTools = import.meta.env.DEV ? new DebugTools(this) : null;
  }

  update(_time: number, delta: number): void {
    this.debugTools?.update(delta / 1000); // FPS counter uses real frame time

    // 0. Frame time cap (50 ms).
    const dt = capFrameDt(delta);

    // 1. Input: move target, then blink. The swept check in step 6 starts from after the blink.
    this.inputHandler.update();
    const playerStart = { x: this.player.position.x, y: this.player.position.y };

    // 2. Stun and blink timers, movement, clamp.
    this.player.update(dt);

    // 3. Player vs walls that are armed and not spent -> stun if not stunned/immune, then mark the wall spent.
    resolveWallStun(this.player, this.walls, this.collision);

    // 4. Score time drives the difficulty, then projectile spawning; owed spawns are caught up
    //    (bounded by the Spawner's 1 ms guard). Speed is fixed at spawn: existing projectiles keep theirs.
    this.score.update(dt);
    const interval = this.difficulty.spawnInterval(this.score.time);
    const speed = PROJECTILE.baseSpeed * this.difficulty.speedMultiplier(this.score.time);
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

    // 5. Move projectiles (nothing is removed yet). Turns happen at the end of the move: the Crescent
    //    inside its update, the Seeker star here, with the player's position after this frame's movement.
    moveProjectiles(this.projectiles, dt);
    retargetProjectiles(this.projectiles, this.player.position);

    // 6. Swept player vs projectiles (F3). Lethal even while stunned or immune.
    if (resolveProjectileHit(this.player, playerStart, this.projectiles, dt, this.collision)) {
      this.endRun();
    }
    // 6b. (v17, v19) Then (hit or not) each Splitter that is due is replaced by its two Shards, aimed at the player.
    this.projectiles = splitProjectiles(this.projectiles, ARENA, this.player.position);
    //    Then remove projectiles outside the arena + 20 px (F5).
    this.projectiles = removeOutsideProjectiles(this.projectiles, ARENA);

    // 7. Draw.
    this.draw();
  }

  private draw(): void {
    this.entityRenderer.draw(this.player, this.walls, this.projectiles);
    this.hud.draw(this.score.time, this.score.high, this.player.blinkRemaining());
  }

  /** Doc 3.5 step 6: ends the run. Phaser pauses and launches before the next frame's update. */
  private endRun(): void {
    this.player.stop();
    this.hud.hideHint();
    const newHigh = this.score.commit();
    this.sessionHigh = this.score.high;
    const data: GameOverData = { time: this.score.time, high: this.score.high, newHigh };
    this.scene.pause();
    this.scene.launch('GameOverScene', data);
  }
}
