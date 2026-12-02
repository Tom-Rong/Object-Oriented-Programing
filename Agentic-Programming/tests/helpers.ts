import type { Vec2 } from '../src/core/interfaces';

/** Deterministic seeded rng (mulberry32) for fuzz tests. */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Scripted rng: returns the given values in order and counts calls; throws when exhausted. */
export function scriptedRng(values: number[]): (() => number) & { calls: number } {
  const fn = (() => {
    if (fn.calls >= values.length) throw new Error('scripted rng exhausted');
    return values[fn.calls++];
  }) as (() => number) & { calls: number };
  fn.calls = 0;
  return fn;
}

export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
