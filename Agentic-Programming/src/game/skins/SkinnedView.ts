import Phaser from 'phaser';
import type { ISkin, ISkinView } from './ISkin';
import type { SkinManager } from './SkinManager';

/**
 * Keeps one view of the active skin on screen: when the skin is switched, the old view is destroyed and the
 * new one built. `onReplace` brings the new view up to date (the scene may be paused).
 * Stops listening when the scene shuts down (Phaser destroys the view's objects then).
 */
export class SkinnedView<V extends ISkinView> {
  private view: V;

  constructor(
    scene: Phaser.Scene,
    skins: SkinManager<ISkin>,
    build: (skin: ISkin) => V,
    onReplace: () => void,
  ) {
    this.view = build(skins.current);
    const stop = skins.onChange(() => {
      this.view.destroy();
      this.view = build(skins.current);
      onReplace();
    });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
  }

  get current(): V {
    return this.view;
  }
}
