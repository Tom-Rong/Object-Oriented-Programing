import { ARENA } from '../../core/config';

/** Positions and sizes that are the same in every skin (doc 2.9). */

/** HUD depth: above the entities, below DebugTools (20). */
export const HUD_DEPTH = 10;
/** Opacity of all HUD parts (doc 2.3 HUD), so projectiles underneath stay visible. */
export const HUD_ALPHA = 0.5;
export const HUD_MARGIN = 16;

const BAR_WIDTH = 200;
const BAR_HEIGHT = 12;
/** The blink bar. */
export const BAR = {
  x: (ARENA.width - BAR_WIDTH) / 2,
  y: ARENA.height - HUD_MARGIN - BAR_HEIGHT,
  width: BAR_WIDTH,
  height: BAR_HEIGHT,
} as const;

/** The Restart button (x and y of its center). */
export const BUTTON = { x: ARENA.width / 2, y: 580, width: 220, height: 64 } as const;

/** Seconds per on/off step of the ring's arming flash (doc 2.4 warning). */
const ARM_FLASH_PERIOD = 0.06;

/** The warning blink is in every skin: visible in even slots, hidden in odd slots, solid once armed. */
export function isRingHidden(wall: { age: number; isArmed(): boolean }): boolean {
  return !wall.isArmed() && Math.floor(wall.age / ARM_FLASH_PERIOD) % 2 === 1;
}

/** Rings fade out over the last second of their lifetime. */
export function ringAlpha(wall: { remaining: number }): number {
  return Math.min(1, 0.35 + wall.remaining);
}
