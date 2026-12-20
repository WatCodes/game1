import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInitialState } from '../src/engine/state';
import { loadFromStorage, resetBackupCache, saveToStorage, serialize } from '../src/store/save';
import { resetStorageState, storageRead, storageReadFailed } from '../src/platform/storage';

/**
 * Codex audit #18: when the browser refuses storage, reads threw at module
 * load and the page stayed blank. Now nothing throws, the game boots fresh,
 * and it won't save over a save it couldn't see.
 */
const g = globalThis as Record<string, unknown>;

function denyStorage() {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    },
  });
}

function workingStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    },
  });
  return map;
}

describe('storage refused', () => {
  beforeEach(() => {
    resetStorageState();
    resetBackupCache();
  });
  afterEach(() => {
    delete g.localStorage;
    resetStorageState();
  });

  it('reads return null instead of throwing, and the failure is remembered', () => {
    denyStorage();
    expect(() => storageRead('anything')).not.toThrow();
    expect(storageRead('anything')).toBeNull();
    expect(storageReadFailed()).toBe(true);
  });

  it('a refused load starts a fresh game rather than crashing', () => {
    denyStorage();
    expect(loadFromStorage()).toBeNull();
  });

  it('never saves over a save it could not read, even once access returns', () => {
    const real = createInitialState(0);
    real.stats.lifetimePower = 9e9;
    denyStorage();
    loadFromStorage(); // launch: refused, the game runs on a fresh state
    const map = workingStorage({ 'kardashev:v1': JSON.stringify(serialize(real)) });
    expect(saveToStorage(createInitialState(0))).toBe(false);
    expect(JSON.parse(map.get('kardashev:v1')!).stats.lifetimePower).toBe(9e9);
  });

  it('having no storage at all (not a refusal) is not counted as a failed read', () => {
    delete g.localStorage;
    expect(storageRead('x')).toBeNull();
    expect(storageReadFailed()).toBe(false);
  });
});
