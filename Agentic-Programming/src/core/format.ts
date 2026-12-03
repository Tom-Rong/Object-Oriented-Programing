import { SCORE } from './config';

/** Doc 3.2: survival time as text with 1 decimal, rounded down. Invalid or negative input gives 0.0. */
export function formatTime(seconds: number): string {
  if (!(seconds > 0)) return '0.0';
  return (Math.floor((seconds + SCORE.formatTolerance) * 10) / 10).toFixed(1);
}

/** Doc 3.2: remaining cooldown as text with 1 decimal, rounded up. Invalid or negative input gives 0.0. */
export function formatCooldown(seconds: number): string {
  if (!(seconds > SCORE.formatTolerance)) return '0.0';
  return (Math.ceil((seconds - SCORE.formatTolerance) * 10) / 10).toFixed(1);
}
