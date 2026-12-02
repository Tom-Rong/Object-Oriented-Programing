/** Game constants from DEVELOPMENT_DOC.md sections 2.3 and 2.4 (v3). Pure data, no Phaser. */
export const ARENA = { width: 1280, height: 800 } as const;

/** Arena size type, used by classes that clamp or test against the arena. */
export interface ArenaSize { readonly width: number; readonly height: number; }

/** Player rules (doc 2.3) and start position at the arena center (doc 2.4). */
export const PLAYER = {
  radius: 14,
  speed: 320,          // px/s
  stopDistance: 2,     // px
  start: { x: ARENA.width / 2, y: ARENA.height / 2 },
} as const;
