/** Game constants from DEVELOPMENT_DOC.md sections 2.3 and 2.4. Pure data, no Phaser. */
export const ARENA = { width: 960, height: 640 } as const;

/** Arena size type, used by classes that clamp or test against the arena. */
export interface ArenaSize { readonly width: number; readonly height: number; }

/** Player rules (doc 2.3) and start position (doc 2.4). */
export const PLAYER = {
  radius: 14,
  speed: 200,          // px/s
  stopDistance: 2,     // px
  start: { x: 480, y: 320 },
} as const;
