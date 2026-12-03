// Achievement definitions kept in this browser between visits (see src/gw2/snapshot.ts for how long and why).
// IndexedDB rather than localStorage, which tops out around 5 MB of UTF-16 and the definitions are about 6 MB of JSON.
// A private window or blocked storage makes every call fail, and the page simply fetches each time.
import type { DefinitionStore } from "../gw2/snapshot.ts";

const DB = "gw2-achievement-hunter";
const STORE = "kept";
const KEY = "definitions";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = act(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const browserStore: DefinitionStore = {
  load: () => run("readonly", s => s.get(KEY)).then(v => v ?? null),
  save: defs => run("readwrite", s => s.put({ savedAt: Date.now(), defs }, KEY)).then(() => {}),
};
