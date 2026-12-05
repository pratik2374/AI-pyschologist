// Private-mode storage: one sealed document per account in this browser's IndexedDB,
// encrypted with a non-extractable device key (lib/privateCrypto.ts). Nothing here is
// ever sent to the server except what a request needs for one reply.

import { newDeviceKey, openJson, sealJson, type Sealed } from './privateCrypto';
import { emptyPrivateData, type PrivateData } from './privateMemory';

const DB_NAME = 'dr-aria-private';
const KEYS = 'keys';
const DATA = 'data';

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = () => {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(KEYS);
      request.result.createObjectStore(DATA);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
};

async function run<T>(store: string, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = action(db.transaction(store, mode).objectStore(store));
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => reject(request.error);
  });
}

async function deviceKey(userId: string): Promise<CryptoKey> {
  const existing = await run<CryptoKey | undefined>(KEYS, 'readonly', (s) => s.get(userId));
  if (existing) return existing;
  const key = await newDeviceKey();
  await run(KEYS, 'readwrite', (s) => s.put(key, userId));
  return key;
}

export async function loadPrivate(userId: string): Promise<PrivateData> {
  const sealed = await run<Sealed | undefined>(DATA, 'readonly', (s) => s.get(userId));
  if (!sealed) return emptyPrivateData();
  return openJson<PrivateData>(await deviceKey(userId), sealed);
}

export async function savePrivate(userId: string, data: PrivateData): Promise<void> {
  const sealed = await sealJson(await deviceKey(userId), data);
  await run(DATA, 'readwrite', (s) => s.put(sealed, userId));
}

/** Removes this account's conversations and device key from this browser. */
export async function erasePrivate(userId: string): Promise<void> {
  await run(DATA, 'readwrite', (s) => s.delete(userId));
  await run(KEYS, 'readwrite', (s) => s.delete(userId));
}
