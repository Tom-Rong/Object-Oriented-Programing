/** Game constants from DEVELOPMENT_DOC.md sections 2.3 and 2.4 (v7). Pure data, no Phaser. */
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

/** Stun rules (doc 2.3, v4): stun length and post-stun immunity. No pushback (frozen in place). */
export const STUN = {
  duration: 1.0,       // s
  immunity: 1.5,       // s, starts when the stun ends
} as const;

/** Stun wall (ring cage) rules (doc 2.4 v7). The ring is centered on the player at spawn time. */
export const WALL = {
  ringRadius: 150,     // px, ring center to the MIDDLE of the band (inner edge 146, outer edge 154)
  thickness: 8,        // px, band width
  spawnInterval: 10.0, // s, first check at 10.0 s (v4, temporary, see doc section 6)
  armTime: 0.3,        // s, flashing warning after spawn: cannot stun yet (counts toward lifetime)
  lifetime: 4.0,       // s (v5, was 8.0)
  max: 1,              // walls alive at once (v4: one at a time)
} as const;

/** Projectile rules (doc 2.3, v6). Base values only until item 5 (DifficultyManager). */
export const PROJECTILE = {
  radius: 6,             // px
  baseSpeed: 180,        // px/s
  outsideMargin: 20,     // px beyond the arena edge before a projectile is removed
  baseInterval: 1000,    // ms between spawns; the first spawn is at 1.0 s
} as const;

/** Frame time cap (doc 2.3 v6, 3.5 step 0): dt passed to core is at most 0.05 s. */
export const FRAME = {
  maxDt: 0.05,           // s
} as const;
