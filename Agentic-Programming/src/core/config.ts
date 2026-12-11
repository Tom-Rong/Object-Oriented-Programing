/** Game constants from DEVELOPMENT_DOC.md sections 2.2 to 2.4 and 2.8 (v13). Pure data, no Phaser. */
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

/** Blink (teleport) rules (doc 2.3 "Blink details (v9)"). */
export const BLINK = {
  range: 150,          // px, instantaneous
  cooldown: 3.0,       // s
  tolerance: 1e-9,     // s, so 3.0 s of summed float dt counts as ready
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
  spawnInterval: 15.0, // s, first check at 15.0 s (v19, was 10.0 s)
  armTime: 0.3,        // s, flashing warning after spawn: cannot stun yet (counts toward lifetime)
  lifetime: 4.0,       // s (v5, was 8.0)
  max: 1,              // walls alive at once (v4: one at a time)
} as const;

/** Projectile rules (doc 2.3, v6). Interval and speed are scaled by DifficultyManager (v8). */
export const PROJECTILE = {
  radius: 6,             // px
  baseSpeed: 180,        // px/s
  outsideMargin: 20,     // px beyond the arena edge before a projectile is removed
  baseInterval: 1000,    // ms between spawns; the first spawn is at 1.0 s
} as const;

/** Projectile types (doc 2.8). Sizes are full sizes, rounded ends included; `speed` multiplies the base speed. */
export const BOLT = { speed: 1.0 } as const;
export const LANCE = { length: 100, thickness: 10, speed: 1.5 } as const;
export const WAVE = { length: 160, thickness: 16, speed: 1.2 } as const;
/** Crescent (v16: radius 18, larger than the player's 14): crosses, turns once past the far edge, flies back to a point 200 px along its starting side. */
export const CRESCENT = { radius: 18, speed: 1.1, returnShift: 200 } as const;
/** Seeker star: turns once, halfway to its aim point, toward the player, unless the player is closer than 120 px. */
export const SEEKER = { radius: 9, speed: 1.0, noTurnDistance: 120 } as const;
/** Splitter (v18): splits once, after flying 400 px from its start, into two Shards (only if its center is inside the arena then). */
export const SPLITTER = { radius: 12, speed: 1.0, splitDistance: 400 } as const;
/** Shard (v19): comes only from a Splitter; starts 12 px left or right of its center and flies straight at the player, at 1.2 x base speed x its multiplier. */
export const SHARD = { radius: 6, speed: 1.2, sideOffset: 12 } as const;

/** Frame time cap (doc 2.3 v6, 3.5 step 0): dt passed to core is at most 0.05 s. */
export const FRAME = {
  maxDt: 0.05,           // s
} as const;

/**
 * Difficulty step (doc 2.3 "Difficulty step", "Difficulty details (v8)"):
 * level = floor(elapsed / 30) (v20, was / 10) with a 1e-9 s tolerance; interval = max(250, 1000 * 0.9^level) ms;
 * speed multiplier = min(2.5, 1.1^level).
 */
export const DIFFICULTY = {
  stepSeconds: 30,         // s per level (v20, was 10)
  tolerance: 1e-9,         // s, so 30.0 s (as a float sum) counts as level 1
  intervalFactor: 0.9,     // spawn interval x 0.9 per level
  minInterval: 250,        // ms, interval floor (reached at level 14 / 420 s)
  speedFactor: 1.1,        // projectile speed x 1.1 per level
  maxSpeedMultiplier: 2.5, // cap (reached at level 10 / 300 s, 450 px/s)
} as const;

/** High score storage key (doc 2.2) and display rounding tolerance (doc 3.2 `formatTime`). */
export const SCORE = {
  storageKey: 'dodgeArena.highScore',
  formatTolerance: 1e-9,   // s, so a float sum just below 12.3 still shows 12.3
} as const;

/** Game over screen (doc 2.3 "Screens"). */
export const GAME_OVER = {
  ignorePresses: 0.3,      // s after the screen opens, so a click made while dying does not restart
} as const;

/** Spawner: intervals below 1 ms count as 1 ms (doc 2.3 v8); steps for the start offset (doc 2.8 v13). */
export const SPAWNER = {
  minInterval: 1,          // ms
  offsetSteps: 30,         // halvings of at most 80 px: far below the 0.01 px of doc 2.8
} as const;
