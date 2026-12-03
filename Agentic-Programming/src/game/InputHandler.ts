import Phaser from 'phaser';
import type { Vec2 } from '../core/interfaces';

/** Commands the input layer can issue. */
export interface InputCommands {
  move(target: Vec2): void;
  blink(cursor: Vec2): void;
}

/**
 * Doc 3.2: converts Phaser pointer/keyboard events into `move(target)` and `blink(cursor)` commands.
 * Right button click or hold sets the move target (doc 2.1); context menu disabled. Only a press
 * that starts over the canvas counts, and it lasts until the right button is released anywhere.
 * Space blinks toward the cursor: one blink per press (key repeat ignored), and the browser's
 * Space page scroll is prevented.
 *
 * Space does nothing until the first pointer event over the canvas since page load (doc 2.3 v9:
 * cursor unknown). Clicks beside the canvas do not count: Phaser sends those as separate "outside"
 * events, which never turn it on.
 *
 * A Space press waits only for the next `update()`. GameScene stops calling `update()` at game
 * over and builds a new InputHandler on restart, so presses during game over are discarded.
 */
export class InputHandler {
  /** Static so that a scene restart keeps it; only a page load resets it. */
  private static cursorKnown = false;
  /** True while a right press that started over the canvas is held. Static: a restart keeps it. */
  private static holding = false;
  private blinkPressed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly commands: InputCommands,
  ) {
    scene.input.mouse?.disableContextMenu();

    const {
      POINTER_DOWN, POINTER_DOWN_OUTSIDE, POINTER_MOVE, POINTER_UP, POINTER_UP_OUTSIDE, POINTER_WHEEL,
    } = Phaser.Input.Events;

    // These follow the right button during game over too, when update() is not called.
    scene.input.on(POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      this.endHoldIfReleased(pointer);
      if (!this.isRightPress(pointer)) return;
      InputHandler.holding = true;
      this.commands.move({ x: pointer.worldX, y: pointer.worldY });
    });
    scene.input.on(POINTER_DOWN_OUTSIDE, (pointer: Phaser.Input.Pointer) => {
      this.endHoldIfReleased(pointer);
      // A new right press in the bars means the old one has ended, even if its release was missed.
      if (this.isRightPress(pointer)) InputHandler.holding = false;
    });
    for (const name of [POINTER_UP, POINTER_UP_OUTSIDE, POINTER_MOVE, POINTER_WHEEL]) {
      scene.input.on(name, this.endHoldIfReleased, this);
    }

    for (const name of [POINTER_DOWN, POINTER_MOVE, POINTER_UP, POINTER_WHEEL]) {
      scene.input.on(name, (pointer: Phaser.Input.Pointer) => {
        // Phaser sets `camera` together with worldX/worldY, only when the pointer is inside the canvas.
        if (pointer.camera) InputHandler.cursorKnown = true;
      });
    }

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
    this.endHoldIfReleased(mouse);
    if (InputHandler.holding) this.commands.move({ x: mouse.worldX, y: mouse.worldY });
    if (this.blinkPressed) {
      this.blinkPressed = false;
      const pointer = this.scene.input.activePointer;
      this.commands.blink({ x: pointer.worldX, y: pointer.worldY });
    }
  }

  /** True when this press is the right button (or Ctrl + left on macOS: Phaser sets buttons to 2). */
  private isRightPress(pointer: Phaser.Input.Pointer): boolean {
    if (pointer !== this.scene.input.mousePointer) return false; // a finger
    return pointer.button === 2 || (pointer.button === 0 && pointer.buttons === 2);
  }

  /** Ends the hold once the mouse's right button is up. Other buttons and fingers do not end it. */
  private endHoldIfReleased(pointer: Phaser.Input.Pointer): void {
    if (pointer === this.scene.input.mousePointer && !pointer.rightButtonDown()) InputHandler.holding = false;
  }

  private onBlinkKey(event: KeyboardEvent): void {
    if (event.repeat) return; // one blink per press
    if (!InputHandler.cursorKnown) return; // cursor unknown: press discarded
    this.blinkPressed = true;
  }
}
