import { LAUNCHABLE_TYPES, ProjectileFactory } from '../src/core/ProjectileFactory';
import { Projectile } from '../src/core/Projectile';
import { Lance } from '../src/core/projectiles/Lance';
import { Wave } from '../src/core/projectiles/Wave';
import { Crescent } from '../src/core/projectiles/Crescent';
import { SeekerStar } from '../src/core/projectiles/SeekerStar';
import { Splitter } from '../src/core/projectiles/Splitter';
import { Shard } from '../src/core/projectiles/Shard';
import { scriptedRng, seededRng } from './helpers';

const factory = new ProjectileFactory();
const make = (roll: number) => factory.create(factory.pick(() => roll), { x: 0, y: 400 }, { x: 1, y: 0 }, 180);

describe('ProjectileFactory (doc 2.8 "Picking a type", V15)', () => {
  it('fixed rng: each sixth picks one type, from the first projectile on', () => {
    const sixth = (i: number) => [i / 6, (i + 0.5) / 6, (i + 1) / 6 - 1e-6];
    const order = [Projectile, Lance, Wave, Crescent, SeekerStar, Splitter];
    order.forEach((type, i) => { for (const roll of sixth(i)) expect(make(roll).constructor).toBe(type); });
  });

  it('every launchable type and the Shard have their own kind (none falls back to the Bolt default)', () => {
    const built = LAUNCHABLE_TYPES.map((t) => t.build({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 100, y: 0 }));
    const shard = new Shard({ x: 0, y: 0 }, { x: 1, y: 0 });
    const kinds = [...built, shard].map((p) => p.kind);
    expect(kinds).toEqual(['bolt', 'lance', 'wave', 'crescent', 'seeker', 'splitter', 'shard']);
    expect(new Set(kinds).size).toBe(7);
    // Each class sets its own kind: only the plain Projectile (the Bolt) uses the default.
    for (const p of [...built.slice(1), shard]) expect(p.kind).not.toBe(new Projectile({ x: 0, y: 0 }, { x: 1, y: 0 }).kind);
  });

  it('all types are equally likely (seeded)', () => {
    const rng = seededRng(8);
    const counts = new Map<unknown, number>();
    for (let i = 0; i < 30000; i++) {
      const t = factory.pick(rng);
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    for (const n of counts.values()) expect(Math.abs(n / 30000 - 1 / 6)).toBeLessThan(0.01);
  });

  it('pick uses exactly one rng value', () => {
    const rng = scriptedRng([0.4]);
    factory.pick(rng);
    expect(rng.calls).toBe(1);
  });

  it.each([[1, 5], [5, 5], [Infinity, 5], [-1, 0], [-Infinity, 0], [Number.NaN, 0]])('rng() === %s picks type %d', (roll, index) => {
    expect(factory.pick(() => roll)).toBe(LAUNCHABLE_TYPES[index]);
  });

  it('speeds: Bolt 1.0x, Lance 1.5x, Wave 1.2x, Crescent 1.1x, Seeker star 1.0x, Splitter 1.0x of the given speed', () => {
    const at = (i: number) => (i + 0.5) / 6;
    [180, 270, 216, 198, 180, 180].forEach((v, i) => expect(make(at(i)).velocity.x).toBeCloseTo(v, 9));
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
