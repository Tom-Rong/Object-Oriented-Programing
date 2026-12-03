import Phaser from 'phaser';
import type { Vec2 } from '../core/interfaces';
import { PointerState } from './PointerState';

/** Commands the input layer can issue. */
export interface InputCommands {
  move(target: Vec2): void;
  blink(cursor: Vec2): void;
}

/**
 * Doc 3.2: converts Phaser pointer/keyboard events into `move(target)` and `blink(cursor)` commands.
 * Right button click or hold sets the move target (doc 2.1). Space blinks toward the cursor: one
 * blink per press (key repeat ignored), and the browser's Space page scroll is prevented.
 *
 * PointerState decides what counts as a right hold and whether the cursor is known yet (if not,
 * Space does nothing). It must be attached to the scene before this class is created.
 *
 * A Space press waits only for the next `update()`. GameScene is paused at game over, so later
 * presses are dropped.
 */
export class InputHandler {
  private blinkPressed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly commands: InputCommands,
  ) {
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (PointerState.isRightPress(scene, pointer)) {
        this.commands.move({ x: pointer.worldX, y: pointer.worldY });
      }
    });

    const keyboard = scene.input.keyboard;
    if (keyboard) {
      keyboard.addCapture('SPACE'); // preventDefault: no page scroll
      keyboard.on('keydown-SPACE', this.onBlinkKey, this);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        keyboard.off('keydown-SPACE', this.onBlinkKey, this);
      });
    }
  }

  /** Call once per frame (doc 3.5 step 1): a held right button updates the target, then the blink. */
  update(): void {
    const mouse = this.scene.input.mousePointer;
    if (PointerState.isHolding(this.scene)) this.commands.move({ x: mouse.worldX, y: mouse.worldY });
    if (this.blinkPressed) {
      this.blinkPressed = false;
      const pointer = this.scene.input.activePointer;
      this.commands.blink({ x: pointer.worldX, y: pointer.worldY });
    }
  }

  private onBlinkKey(event: KeyboardEvent): void {
    if (event.repeat) return; // one blink per press
    if (!PointerState.cursorKnown) return; // cursor unknown: press discarded
    this.blinkPressed = true;
  }
}
