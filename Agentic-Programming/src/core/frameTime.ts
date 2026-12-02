import { FRAME } from './config';

/**
 * Doc 3.5 step 0 / 2.3 "Frame time cap" (v6): converts Phaser's frame delta (ms) into the `dt`
 * (s) passed to core, capped at 0.05 s. Negative or NaN deltas give 0; Infinity gives the cap.
 */
export function capFrameDt(deltaMs: number, maxDt: number = FRAME.maxDt): number {
  if (Number.isNaN(deltaMs) || deltaMs <= 0) return 0;
  return Math.min(deltaMs / 1000, maxDt);
}
