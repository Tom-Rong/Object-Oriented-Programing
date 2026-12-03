import { SKIN_STORAGE_KEY, SkinManager } from '../src/game/skins/SkinManager';
import type { IStorage } from '../src/core/interfaces';

const BINARY = { id: 'binary' };
const CLASSIC = { id: 'classic' };

class MockStorage implements IStorage {
  readonly writes: Array<[string, string]> = [];
  readonly reads: string[] = [];

  constructor(private value: string | null = null) {}

  getItem(key: string): string | null {
    this.reads.push(key);
    return this.value;
  }

  setItem(key: string, value: string): void {
    this.writes.push([key, value]);
    this.value = value;
  }
}

const blocked = (): never => {
  throw new Error('SecurityError');
};
const make = (storage: IStorage) => new SkinManager(storage, [BINARY, CLASSIC]);

describe('SkinManager loading (doc 2.9)', () => {
  it('reads only the key dodgeArena.skin', () => {
    const storage = new MockStorage();
    make(storage);
    expect(SKIN_STORAGE_KEY).toBe('dodgeArena.skin');
    expect(storage.reads.length).toBeGreaterThan(0);
    expect(storage.reads.every((key) => key === 'dodgeArena.skin')).toBe(true);
  });

  it('is Binary on the first visit, and loading saves nothing', () => {
    const storage = new MockStorage();
    expect(make(storage).current).toBe(BINARY);
    expect(storage.writes).toEqual([]);
  });

  it('loads a saved skin', () => {
    expect(make(new MockStorage('classic')).current).toBe(CLASSIC);
    expect(make(new MockStorage('binary')).current).toBe(BINARY);
  });

  it.each(['', 'neon', 'CLASSIC', ' classic', '0', 'null', 'toString'])('is Binary for the unknown value "%s"', (value) => {
    expect(make(new MockStorage(value)).current).toBe(BINARY);
  });

  it('is Binary when storage cannot be read', () => {
    expect(make({ getItem: blocked, setItem: blocked }).current).toBe(BINARY);
  });
});

describe('SkinManager switching (doc 2.9)', () => {
  it('goes round all skins and saves each choice', () => {
    const storage = new MockStorage();
    const skins = make(storage);
    skins.switchToNext();
    expect(skins.current).toBe(CLASSIC);
    skins.switchToNext();
    expect(skins.current).toBe(BINARY);
    expect(storage.writes).toEqual([['dodgeArena.skin', 'classic'], ['dodgeArena.skin', 'binary']]);
  });

  it('works with one skin and with three', () => {
    const one = new SkinManager(new MockStorage(), [BINARY]);
    one.switchToNext();
    expect(one.current).toBe(BINARY);
    const three = new SkinManager(new MockStorage('classic'), [BINARY, CLASSIC, { id: 'third' }]);
    three.switchToNext();
    expect(three.current.id).toBe('third');
    three.switchToNext();
    expect(three.current).toBe(BINARY);
  });

  it('keeps the choice for the next page load', () => {
    const storage = new MockStorage();
    make(storage).switchToNext();
    expect(make(storage).current).toBe(CLASSIC);
  });

  it('still switches and tells the listeners when saving fails', () => {
    const skins = make({ getItem: () => null, setItem: blocked });
    const listener = vi.fn();
    skins.onChange(listener);
    skins.switchToNext();
    expect(skins.current).toBe(CLASSIC);
    expect(listener).toHaveBeenCalledTimes(1);
    skins.switchToNext();
    expect(skins.current).toBe(BINARY);
  });
});

describe('SkinManager listeners', () => {
  it('are told after the switch, until removed', () => {
    const skins = make(new MockStorage());
    const seen: string[] = [];
    const stop = skins.onChange(() => seen.push(skins.current.id));
    skins.switchToNext();
    skins.switchToNext();
    stop();
    stop(); // twice is harmless
    skins.switchToNext();
    expect(seen).toEqual(['classic', 'binary']);
  });

  it('may be removed or added during a switch', () => {
    const skins = make(new MockStorage());
    const late = vi.fn();
    const stop = skins.onChange(() => {
      stop();
      skins.onChange(late);
    });
    skins.switchToNext();
    expect(late).not.toHaveBeenCalled();
    skins.switchToNext();
    expect(late).toHaveBeenCalledTimes(1);
  });
});
