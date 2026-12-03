import Phaser from 'phaser';

/**
 * Doc 2.1: the K key, one switch per press (key repeat ignored). It listens on the window, once per page
 * load, so it works the same in every scene (also while GameScene is paused) and never piles up.
 * Shortcuts such as Ctrl + K are left to the browser.
 */
export function listenForSkinKey(onPress: () => void): void {
  window.addEventListener('keydown', (event) => {
    if (event.keyCode !== Phaser.Input.Keyboard.KeyCodes.K) return; // the same key test Phaser uses for P and Space
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    onPress();
  });
}
