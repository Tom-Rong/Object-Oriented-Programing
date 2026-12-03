import type Phaser from 'phaser';
import type { Player } from '../../core/Player';
import type { Projectile } from '../../core/Projectile';
import type { StunWall } from '../../core/StunWall';

/** Something a skin put on the screen. `destroy` removes all of it (used when the skin is switched). */
export interface ISkinView { destroy(): void; }

/** The arena background and everything in it. */
export interface IArenaView extends ISkinView {
  draw(player: Player, walls: readonly StunWall[], projectiles: readonly Projectile[]): void;
}

/** The HUD. `filled` is how full the blink bar is, 0 to 1. */
export interface IHudView extends ISkinView {
  draw(time: string, best: string, blink: string, filled: number): void;
  /** The `K: skin` hint. */
  setHintVisible(visible: boolean): void;
}

/** The dimmed overlay with the result and the Restart button (looks only; the scene handles the mouse). */
export interface IGameOverView extends ISkinView {
  setHover(hover: boolean): void;
}

/** The result lines of the game over screen. */
export interface GameOverLines { readonly time: string; readonly best: string; readonly newHigh: boolean; }

/** Doc 2.9: how the game looks. A skin holds no game state and never changes it. */
export interface ISkin {
  /** The text saved in storage. */
  readonly id: string;
  createArena(scene: Phaser.Scene): IArenaView;
  createHud(scene: Phaser.Scene): IHudView;
  createGameOver(scene: Phaser.Scene, lines: GameOverLines): IGameOverView;
}
