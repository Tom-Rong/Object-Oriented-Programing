import { LAUNCHABLE_TYPES, ProjectileFactory } from '../src/core/ProjectileFactory';
import { Projectile } from '../src/core/Projectile';
import { Lance } from '../src/core/projectiles/Lance';
import { Wave } from '../src/core/projectiles/Wave';
import { Crescent } from '../src/core/projectiles/Crescent';
import { SeekerStar } from '../src/core/projectiles/SeekerStar';
import { scriptedRng, seededRng } from './helpers';

const factory = new ProjectileFactory();
const make = (roll: number) => factory.create(factory.pick(() => roll), { x: 0, y: 400 }, { x: 1, y: 0 }, 180);

describe('ProjectileFactory (doc 2.8 "Picking a type", V15)', () => {
  it('fixed rng: each fifth picks one type, from the first projectile on', () => {
    for (const roll of [0, 0.1, 0.1999]) expect(make(roll).constructor).toBe(Projectile);
    for (const roll of [0.2, 0.3, 0.3999]) expect(make(roll).constructor).toBe(Lance);
    for (const roll of [0.4, 0.5, 0.5999]) expect(make(roll).constructor).toBe(Wave);
    for (const roll of [0.6, 0.7, 0.7999]) expect(make(roll).constructor).toBe(Crescent);
    for (const roll of [0.8, 0.9, 0.999999]) expect(make(roll).constructor).toBe(SeekerStar);
  });

  it('the five launchable types have five different kinds', () => {
    const kinds = LAUNCHABLE_TYPES.map((t) => t.build({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 100, y: 0 }).kind);
    expect(kinds).toEqual(['bolt', 'lance', 'wave', 'crescent', 'seeker']);
  });

  it('all types are equally likely (seeded)', () => {
    const rng = seededRng(8);
    const counts = new Map<unknown, number>();
    for (let i = 0; i < 30000; i++) {
      const t = factory.pick(rng);
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    expect(counts.size).toBe(5);
    for (const n of counts.values()) expect(Math.abs(n / 30000 - 1 / 5)).toBeLessThan(0.01);
  });

  it('pick uses exactly one rng value', () => {
    const rng = scriptedRng([0.4]);
    factory.pick(rng);
    expect(rng.calls).toBe(1);
  });

  it.each([[1, 4], [5, 4], [Infinity, 4], [-1, 0], [-Infinity, 0], [Number.NaN, 0]])('rng() === %s picks type %d', (roll, index) => {
    expect(factory.pick(() => roll)).toBe(LAUNCHABLE_TYPES[index]);
  });

  it('speeds: Bolt 1.0x, Lance 1.5x, Wave 1.2x, Crescent 1.1x, Seeker star 1.0x of the given speed', () => {
    expect(make(0).velocity.x).toBeCloseTo(180, 9);
    expect(make(0.3).velocity.x).toBeCloseTo(270, 9);
    expect(make(0.5).velocity.x).toBeCloseTo(216, 9);
    expect(make(0.7).velocity.x).toBeCloseTo(198, 9);
    expect(make(0.9).velocity.x).toBeCloseTo(180, 9);
  });

  it('create passes the aim point on (the Seeker star decides halfway to it)', () => {
    const seeker = LAUNCHABLE_TYPES[4];
    const p = factory.create(seeker, { x: 0, y: 400 }, { x: 1, y: 0 }, 180, { x: 600, y: 400 }) as SeekerStar;
    expect(p.decideAfter).toBe(300);
    const noAim = factory.create(seeker, { x: 0, y: 400 }, { x: 1, y: 0 }, 180) as SeekerStar;
    expect(noAim.decideAfter).toBe(500); // without an aim point: 1000 px ahead
  });

  it('no type is slower than 1.0x (doc 2.8 Pace, V19)', () => {
    for (const type of LAUNCHABLE_TYPES) expect(type.speed).toBeGreaterThanOrEqual(1);
  });

  it("each type's reach equals the reach of the projectile it builds", () => {
    for (const type of LAUNCHABLE_TYPES) expect(type.build({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 100, y: 0 }).reach).toBe(type.reach);
  });

  it('rejects an empty type list', () => {
    expect(() => new ProjectileFactory([])).toThrow();
  });
});
