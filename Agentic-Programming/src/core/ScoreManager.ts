import type { IStorage, IUpdatable } from './interfaces';
import { SCORE } from './config';

/**
 * Doc 3.2 / 2.3 "Score details (v10)": tracks the survival time of one run and loads/saves the high
 * score through an injected IStorage. Storage errors never stop the game.
 */
export class ScoreManager implements IUpdatable {
  private elapsed = 0;
  private best: number;
  private committed = false;

  /**
   * @param sessionHigh best high score already known in this page session. It is used when it beats
   *   the stored value, so a high score whose save failed is kept for a later run.
   */
  constructor(private readonly storage: IStorage, sessionHigh = 0) {
    this.best = Math.max(this.load(), sessionHigh);
  }

  /** Survival time of this run in seconds (the sum of all `dt`). */
  get time(): number {
    return this.elapsed;
  }

  /** The high score in seconds. It only changes in `commit()`. */
  get high(): number {
    return this.best;
  }

  update(dt: number): void {
    if (dt > 0) this.elapsed += dt;
  }

  /** Ends the run. Saves and returns true only for a new high score; later calls do nothing. */
  commit(): boolean {
    if (this.committed) return false;
    this.committed = true;
    if (!(this.elapsed > this.best)) return false;
    this.best = this.elapsed;
    try {
      this.storage.setItem(SCORE.storageKey, String(this.elapsed));
    } catch {
      // Storage blocked or full: the new high stays in memory.
    }
    return true;
  }

  /** The stored high score; 0 when it is missing, not a finite number, negative, or unreadable. */
  private load(): number {
    try {
      const value = Number(this.storage.getItem(SCORE.storageKey));
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
      return 0;
    }
  }
}
