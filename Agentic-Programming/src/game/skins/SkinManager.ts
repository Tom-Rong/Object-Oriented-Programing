import type { IStorage } from '../../core/interfaces';

/** Doc 2.9 saving. */
export const SKIN_STORAGE_KEY = 'dodgeArena.skin';

/**
 * Doc 3.2 (v14): which skin is active; switches, loads and saves the choice. One instance lives for the
 * whole page, so restarts keep the skin. Storage errors never stop the game.
 * It only needs each skin's `id`, so it can be tested without Phaser.
 */
export class SkinManager<S extends { readonly id: string }> {
  private index: number;
  private readonly listeners = new Set<() => void>();

  /** @param skins in switching order; the first one is the default. */
  constructor(private readonly storage: IStorage, private readonly skins: readonly [S, ...S[]]) {
    this.index = Math.max(0, skins.findIndex((skin) => skin.id === this.load()));
  }

  get current(): S {
    return this.skins[this.index] ?? this.skins[0];
  }

  /** Makes the next skin active, saves it, and tells the listeners. */
  switchToNext(): void {
    this.index = (this.index + 1) % this.skins.length;
    try {
      this.storage.setItem(SKIN_STORAGE_KEY, this.current.id);
    } catch {
      // Storage blocked or full: the choice lasts until the page is closed.
    }
    for (const listener of [...this.listeners]) listener();
  }

  /** Calls `listener` after every switch, until the returned function is called. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private load(): string | null {
    try {
      return this.storage.getItem(SKIN_STORAGE_KEY);
    } catch {
      return null;
    }
  }
}
