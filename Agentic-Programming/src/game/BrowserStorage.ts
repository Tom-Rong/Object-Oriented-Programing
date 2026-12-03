import type { IStorage } from '../core/interfaces';

/**
 * Doc 3.2: IStorage over `localStorage`. It is looked up on each call, so a blocked `localStorage`
 * throws inside the call, where ScoreManager catches it.
 */
export class BrowserStorage implements IStorage {
  getItem(key: string): string | null {
    return window.localStorage.getItem(key);
  }

  setItem(key: string, value: string): void {
    window.localStorage.setItem(key, value);
  }
}
