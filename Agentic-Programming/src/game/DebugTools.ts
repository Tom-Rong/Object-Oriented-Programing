import Phaser from 'phaser';
import { ARENA } from '../core/config';

/** Projectiles requested per P key press (doc 3.2 DebugTools, V14). */
const BURST_SIZE = 100;
/** Seconds between FPS text refreshes (doc 3.2 DebugTools). */
const FPS_REFRESH = 0.25;

/**
 * Doc 3.2 / V14: dev-only stress tools. GameScene creates this only when `import.meta.env.DEV`,
 * so production builds contain neither the FPS counter nor the P key.
 *
 * - FPS counter in the bottom-left corner, from `game.loop.actualFps`, refreshed every 0.25 s.
 * - P key: each press (held-key repeats ignored) queues one burst of 100 projectiles. GameScene
 *   collects the queue with `takeBurst()` in frame step 4 and spawns them through `Spawner.spawn`.
 *
 * Restart safety: the text belongs to the scene's display list and the key listener to the
 * scene's KeyboardPlugin; both are destroyed / removed on scene shutdown, and the listener is
 * also removed explicitly here, so `scene.restart()` never duplicates them.
 */
export class DebugTools {
  private readonly fpsText: Phaser.GameObjects.Text;
  private sinceRefresh = 0;
  private pending = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.fpsText = scene.add.text(8, ARENA.height - 8, 'FPS: --', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#9fe870',
    }).setOrigin(0, 1).setDepth(20);
    this.refreshFps();

    const keyboard = scene.input.keyboard;
    if (keyboard) {
      keyboard.on('keydown-P', this.onBurstKey, this);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        keyboard.off('keydown-P', this.onBurstKey, this);
      });
    }
  }

  /** Advances the FPS refresh timer by real (uncapped) frame time in seconds. */
  update(realDt: number): void {
    if (realDt > 0) this.sinceRefresh += realDt;
    if (this.sinceRefresh >= FPS_REFRESH) {
      this.sinceRefresh = 0;
      this.refreshFps();
    }
  }

  /** Returns the number of projectiles requested since the last call and clears the queue. */
  takeBurst(): number {
    const n = this.pending;
    this.pending = 0;
    return n;
  }

  private onBurstKey(event: KeyboardEvent): void {
    if (event.repeat) return; // one burst per press
    this.pending += BURST_SIZE;
  }

  private refreshFps(): void {
    this.fpsText.setText(`FPS: ${Math.round(this.scene.game.loop.actualFps)}`);
  }
}
