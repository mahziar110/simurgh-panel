import type { Tokens } from './tokens';

/**
 * A second copy of the tokens, in IndexedDB. A change to localStorage can reach
 * other tabs late, so a tab that waited for its turn to refresh could still read
 * the used refresh token there. IndexedDB always returns the last finished write.
 */
const STORE = 'tokens';
const KEY = 'current';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('simurgh', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  try {
    const database = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(STORE, mode);
        const request = work(transaction.objectStore(STORE));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  } catch {
    // Some private windows have no IndexedDB. localStorage alone is right for a single tab.
    return null;
  }
}

export const readShared = () => run<Tokens | undefined>('readonly', (store) => store.get(KEY));
export const writeShared = (tokens: Tokens) => run('readwrite', (store) => store.put(tokens, KEY));
export const clearShared = () => run('readwrite', (store) => store.delete(KEY));
