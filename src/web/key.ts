// The API key, kept in this browser's storage and nowhere else. Storage can be refused (a private window); the key
// then lasts until the page closes.
const KEY = "gw2-api-key";

export function loadKey(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveKey(key: string) {
  try {
    localStorage.setItem(KEY, key);
  } catch {
    // Refused: kept in memory only.
  }
}

export function forgetKey() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}

/** Enough of a key to tell it apart from another. */
export const masked = (key: string) => `${key.slice(0, 8)}…${key.slice(-4)}`;
