import Phaser from 'phaser';
import type { Vec2 } from '../core/interfaces';

/** Commands the input layer can issue. Dash is added in backlog item 6. */
export interface InputCommands {
  move(target: Vec2): void;
}

/**
 * Doc 3.2: converts Phaser pointer events into `move(target)` commands.
 * Right button click or hold sets the move target (doc 2.1); context menu disabled.
 */
export class InputHandler {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly commands: InputCommands,
  ) {
    scene.input.mouse?.disableContextMenu();
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.rightButtonDown()) this.commands.move({ x: pointer.worldX, y: pointer.worldY });
    });
  }

  /** Call once per frame (doc 3.5 step 1): a held right button keeps updating the target. */
  update(): void {
    const pointer = this.scene.input.activePointer;
    if (pointer.rightButtonDown()) this.commands.move({ x: pointer.worldX, y: pointer.worldY });
  }
}
