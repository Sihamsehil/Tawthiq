import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { sha256 } from 'ethers';

configure({ asyncUtilTimeout: 4000 });

// In Vitest's jsdom environment, Node's crypto returns a Buffer from the outer V8
// realm, which fails ethers' `instanceof Uint8Array` check inside jsdom's realm.
// Copying the digest into the active realm's Uint8Array keeps tests using ethers.sha256 cleanly.
const originalSha256 = sha256._;
sha256.register((data: Uint8Array) => new Uint8Array(originalSha256(data)));

// Node 25 exposes an experimental `localStorage` getter that resolves to `undefined`
// without `--localstorage-file`. Provide an in-memory Storage polyfill in tests if missing.
if (
  typeof window !== 'undefined' &&
  (!window.localStorage || typeof window.localStorage.getItem !== 'function')
) {
  const store = new Map<string, string>();
  const memoryStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, 'localStorage', {
    value: memoryStorage,
    configurable: true,
    writable: true,
  });
}

