import { DIFFICULTY, PROJECTILE } from './config';

/**
 * Doc 3.2: turns elapsed run time into a spawn interval and a speed multiplier.
 * Pure and stateless (doc 2.3 "Difficulty details (v8)"): the caller passes `ScoreManager.time`.
 *
 * level = floor((elapsed + 1e-9) / 30) (v20, was / 10); negative, NaN or missing elapsed counts as level 0.
 * spawnInterval = max(250, 1000 * 0.9^level) ms; speedMultiplier = min(2.5, 1.1^level).
 */
export class DifficultyManager {
  /** Spawn interval in **ms** for the given elapsed run time in seconds. */
  spawnInterval(elapsed: number): number {
    const level = this.level(elapsed);
    return Math.max(DIFFICULTY.minInterval, PROJECTILE.baseInterval * DIFFICULTY.intervalFactor ** level);
  }

  /** Projectile speed multiplier (applied to `PROJECTILE.baseSpeed` at spawn time only). */
  speedMultiplier(elapsed: number): number {
    const level = this.level(elapsed);
    return Math.min(DIFFICULTY.maxSpeedMultiplier, DIFFICULTY.speedFactor ** level);
  }

  /** Difficulty level; 0 for elapsed < 30 s and for negative or NaN input. */
  private level(elapsed: number): number {
    if (!(elapsed > 0)) return 0;
    return Math.floor((elapsed + DIFFICULTY.tolerance) / DIFFICULTY.stepSeconds);
  }
}
