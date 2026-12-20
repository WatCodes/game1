/**
 * Every localStorage access goes through here, and none of it throws.
 *
 * Storage can be refused outright — a privacy mode, a WebView with site data
 * blocked, a security error on the `localStorage` getter itself (even
 * `typeof localStorage` can throw then). Several reads used to run at module
 * load, outside any try, so a refusal took the whole page down to a blank
 * screen before React mounted. Codex audit #18.
 *
 * A failed READ is remembered: if the game couldn't see the save at launch,
 * it must not write over it later in the session either (see `saveToStorage`),
 * or regaining access would replace real progress with a fresh game.
 */
let readFailed = false;

/**
 * The Storage object; null where there is none (Node, tests) — that is no
 * storage, not a refusal. 'denied' when the getter itself throws, which is how
 * a browser that blocks site data refuses.
 */
function store(): Storage | null | 'denied' {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return 'denied';
  }
}

/** The stored string, or null when absent or unreadable. Never throws. */
export function storageRead(key: string): string | null {
  const ls = store();
  if (ls === 'denied') readFailed = true;
  if (!ls || ls === 'denied') return null;
  try {
    return ls.getItem(key);
  } catch {
    readFailed = true;
    return null;
  }
}

/** False when the write didn't land. Never throws. */
export function storageWrite(key: string, value: string): boolean {
  const ls = store();
  if (!ls || ls === 'denied') return false;
  try {
    ls.setItem(key, value);
    return true;
  } catch (err) {
    console.error(`Storage write failed for "${key}"`, err);
    return false;
  }
}

export function storageRemove(key: string): void {
  try {
    const ls = store();
    if (ls && ls !== 'denied') ls.removeItem(key);
  } catch {
    // Nothing to do: the key stays, which is the safe direction.
  }
}

/** Every key, or [] when storage can't be listed. */
export function storageKeys(): string[] {
  const ls = store();
  if (!ls || ls === 'denied' || typeof ls.length !== 'number' || typeof ls.key !== 'function') return [];
  try {
    const out: string[] = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k) out.push(k);
    }
    return out;
  } catch {
    return [];
  }
}

/** True once any read has failed this session. */
export const storageReadFailed = (): boolean => readFailed;

/** Test seam. */
export function resetStorageState(): void {
  readFailed = false;
}
