import Phaser from 'phaser';

/**
 * Doc 3.2: the page-wide "cursor known" and "right hold" flags (doc 2.1, 2.3). Both are static, so
 * they survive scene changes; only a page load resets them.
 *
 * Every scene calls `attach` in create(), because a paused or stopped scene hears no mouse events.
 * Phaser removes the listeners when the scene shuts down (InputPlugin.shutdown).
 */
export class PointerState {
  private static known = false;
  private static holding = false;

  /** True after the first pointer event over the canvas. Clicks in the bars do not count. */
  static get cursorKnown(): boolean {
    return PointerState.known;
  }

  /** True while a right press that started over the canvas is still held. */
  static isHolding(scene: Phaser.Scene): boolean {
    PointerState.endHoldIfReleased(scene, scene.input.mousePointer);
    return PointerState.holding;
  }

  /** True when this press is the mouse's right button (or Ctrl + left on macOS: Phaser sets buttons to 2). */
  static isRightPress(scene: Phaser.Scene, pointer: Phaser.Input.Pointer): boolean {
    if (pointer !== scene.input.mousePointer) return false; // a finger
    return pointer.button === 2 || (pointer.button === 0 && pointer.buttons === 2);
  }

  /** True when this press is the left button or a finger (not Ctrl + left on macOS). */
  static isLeftPress(scene: Phaser.Scene, pointer: Phaser.Input.Pointer): boolean {
    return pointer.button === 0 && !PointerState.isRightPress(scene, pointer);
  }

  /** Call once in a scene's create(). */
  static attach(scene: Phaser.Scene): void {
    const {
      POINTER_DOWN, POINTER_DOWN_OUTSIDE, POINTER_MOVE, POINTER_UP, POINTER_UP_OUTSIDE, POINTER_WHEEL,
    } = Phaser.Input.Events;

    scene.input.on(POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      PointerState.endHoldIfReleased(scene, pointer);
      if (PointerState.isRightPress(scene, pointer)) PointerState.holding = true;
    });
    scene.input.on(POINTER_DOWN_OUTSIDE, (pointer: Phaser.Input.Pointer) => {
      PointerState.endHoldIfReleased(scene, pointer);
      // A new right press in the bars means the old one has ended, even if its release was missed.
      if (PointerState.isRightPress(scene, pointer)) PointerState.holding = false;
    });
    for (const name of [POINTER_UP, POINTER_UP_OUTSIDE, POINTER_MOVE, POINTER_WHEEL]) {
      scene.input.on(name, (pointer: Phaser.Input.Pointer) => {
        PointerState.endHoldIfReleased(scene, pointer);
      });
    }

    for (const name of [POINTER_DOWN, POINTER_MOVE, POINTER_UP, POINTER_WHEEL]) {
      scene.input.on(name, (pointer: Phaser.Input.Pointer) => {
        // Phaser sets `camera` together with worldX/worldY, only when the pointer is inside the canvas.
        if (pointer.camera) PointerState.known = true;
      });
    }
  }

  /** Ends the hold once the mouse's right button is up. Other buttons and fingers do not end it. */
  private static endHoldIfReleased(scene: Phaser.Scene, pointer: Phaser.Input.Pointer): void {
    if (pointer === scene.input.mousePointer && !pointer.rightButtonDown()) PointerState.holding = false;
  }
}
