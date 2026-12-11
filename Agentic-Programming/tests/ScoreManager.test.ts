import { ScoreManager } from '../src/core/ScoreManager';
import { DifficultyManager } from '../src/core/DifficultyManager';
import { SCORE } from '../src/core/config';
import type { IStorage } from '../src/core/interfaces';

const KEY = 'dodgeArena.highScore';

/** In-memory IStorage that records every write. */
class MockStorage implements IStorage {
  readonly data = new Map<string, string>();
  readonly writes: Array<[string, string]> = [];
  reads = 0;

  constructor(stored?: string) {
    if (stored !== undefined) this.data.set(KEY, stored);
  }

  getItem(key: string): string | null {
    this.reads++;
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.writes.push([key, value]);
    this.data.set(key, value);
  }
}

const blocked = (): never => {
  throw new Error('SecurityError');
};

describe('ScoreManager time (doc 2.3 v10)', () => {
  it('starts at 0 and adds up dt', () => {
    const score = new ScoreManager(new MockStorage());
    expect(score.time).toBe(0);
    score.update(0.05);
    score.update(0.25);
    expect(score.time).toBeCloseTo(0.3, 12);
  });

  it.each([0, -1, Number.NaN])('dt %s changes nothing', (dt) => {
    const score = new ScoreManager(new MockStorage());
    score.update(2);
    score.update(dt);
    expect(score.time).toBe(2);
  });

  it('does not raise the high score while the run goes on', () => {
    const score = new ScoreManager(new MockStorage('5'));
    score.update(9);
    expect(score.high).toBe(5);
  });
});

describe('ScoreManager loading', () => {
  it('uses the key dodgeArena.highScore', () => {
    expect(SCORE.storageKey).toBe(KEY);
    expect(new ScoreManager(new MockStorage('45.678')).high).toBe(45.678);
  });

  it('missing value counts as 0', () => {
    expect(new ScoreManager(new MockStorage()).high).toBe(0);
  });

  it.each(['', ' ', 'abc', '12abc', 'NaN', 'Infinity', '-Infinity', '-5', '-0', '1e999', '{}', 'null'])(
    'bad stored value "%s" counts as 0', (stored) => {
      expect(new ScoreManager(new MockStorage(stored)).high).toBe(0);
    },
  );

  it('reads storage once', () => {
    const storage = new MockStorage('5');
    const score = new ScoreManager(storage);
    score.update(10);
    score.commit();
    void score.high;
    expect(storage.reads).toBe(1);
  });
});

describe('ScoreManager commit', () => {
  it('a longer time is a new high: returns true and saves String(time)', () => {
    const storage = new MockStorage('5');
    const score = new ScoreManager(storage);
    for (let i = 0; i < 70; i++) score.update(0.1); // a float sum with full precision
    expect(score.commit()).toBe(true);
    expect(score.high).toBe(score.time);
    expect(storage.writes).toEqual([[KEY, String(score.time)]]);
  });

  it.each([4.999, 5])('time %s against high 5 is not a new high and saves nothing', (time) => {
    const storage = new MockStorage('5');
    const score = new ScoreManager(storage);
    score.update(time);
    expect(score.commit()).toBe(false);
    expect(score.high).toBe(5);
    expect(storage.writes).toEqual([]);
  });

  it('time 0 with no stored score is not a new high', () => {
    expect(new ScoreManager(new MockStorage()).commit()).toBe(false);
  });

  it('a bad stored value is replaced by the new high', () => {
    const storage = new MockStorage('abc');
    const score = new ScoreManager(storage);
    score.update(1);
    expect(score.commit()).toBe(true);
    expect(storage.data.get(KEY)).toBe('1');
  });

  it('works once per run, after a new high and after a miss', () => {
    const storage = new MockStorage('5');
    const won = new ScoreManager(storage);
    won.update(6);
    expect(won.commit()).toBe(true);
    won.update(1);
    expect(won.commit()).toBe(false);
    expect(won.high).toBe(6);
    expect(storage.writes).toHaveLength(1);

    const missed = new ScoreManager(storage);
    missed.update(1);
    expect(missed.commit()).toBe(false);
    missed.update(100);
    expect(missed.commit()).toBe(false);
    expect(storage.writes).toHaveLength(1);
  });

  it('the high score persists across two instances on one storage (V10)', () => {
    const storage = new MockStorage();
    const first = new ScoreManager(storage);
    for (let i = 0; i < 123; i++) first.update(1 / 60);
    first.commit();
    const second = new ScoreManager(storage);
    expect(second.high).toBe(first.time);
    expect(second.time).toBe(0);
  });
});

describe('ScoreManager when storage throws', () => {
  it('read fails: high is 0 and the run can still be saved', () => {
    const storage = new MockStorage('5');
    const score = new ScoreManager({ getItem: blocked, setItem: (k, v) => storage.setItem(k, v) });
    expect(score.high).toBe(0);
    score.update(1);
    expect(score.commit()).toBe(true);
    expect(storage.writes).toEqual([[KEY, '1']]);
  });

  it('write fails: commit still returns true and keeps the new high', () => {
    const score = new ScoreManager({ getItem: () => '5', setItem: blocked });
    score.update(6);
    expect(score.commit()).toBe(true);
    expect(score.high).toBe(6);
  });

  it('a later run in the same page session keeps a high that could not be saved', () => {
    const storage: IStorage = { getItem: blocked, setItem: blocked };
    const first = new ScoreManager(storage);
    first.update(6);
    first.commit();
    const second = new ScoreManager(storage, first.high);
    expect(second.high).toBe(6);
    second.update(5);
    expect(second.commit()).toBe(false);
  });

  it('a better stored value beats the session high', () => {
    expect(new ScoreManager(new MockStorage('8'), 6).high).toBe(8);
  });
});

describe('difficulty driven by ScoreManager.time (doc 2.3 v8, v10)', () => {
  const dm = new DifficultyManager();

  it.each([[0.05, 20], [1 / 60, 60]])('with frames of %s s each step comes every 30 s (v20)', (dt, perSecond) => {
    const score = new ScoreManager(new MockStorage());
    for (let frame = 1; frame <= 450 * perSecond; frame++) {
      score.update(dt);
      // Skip the frames around each boundary; the next test checks one exactly.
      const nearBoundary = (frame + 1) % (30 * perSecond) <= 2;
      if (nearBoundary) continue;
      const level = Math.floor(frame / (30 * perSecond));
      expect(dm.spawnInterval(score.time)).toBeCloseTo(Math.max(250, 1000 * 0.9 ** level), 9);
      expect(dm.speedMultiplier(score.time)).toBeCloseTo(Math.min(2.5, 1.1 ** level), 12);
    }
  });

  it('level 1 starts exactly at 30.0 s (frame 600 of 0.05 s)', () => {
    const score = new ScoreManager(new MockStorage());
    for (let i = 0; i < 599; i++) score.update(0.05);
    expect(dm.spawnInterval(score.time)).toBe(1000);
    score.update(0.05);
    expect(dm.spawnInterval(score.time)).toBeCloseTo(900, 9);
    expect(dm.speedMultiplier(score.time)).toBeCloseTo(1.1, 12);
  });
});
