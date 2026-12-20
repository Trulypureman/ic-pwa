/**
 * The order book on this phone, kept in IndexedDB (room for hundreds of
 * orders with previews; localStorage is too small). Nothing leaves the phone
 * unless staff tap Share.
 */
import type { Order } from '../../core/orders';

const DB = 'synly-staff',
  STORE = 'orders';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'no' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode),
        req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const allOrders = () => run<Order[]>('readonly', (s) => s.getAll());
export const getOrder = (no: string) => run<Order | undefined>('readonly', (s) => s.get(no));
export const putOrders = (orders: Order[]) =>
  run<void>('readwrite', (s) => {
    for (const o of orders) s.put(o);
  });
export const deleteOrders = (nos: string[]) =>
  run<void>('readwrite', (s) => {
    for (const no of nos) s.delete(no);
  });
/** Remove the whole order book (Reset staff mode). */
export const wipeOrders = () =>
  new Promise<void>((resolve) => {
    const r = indexedDB.deleteDatabase(DB);
    r.onsuccess = r.onerror = r.onblocked = () => resolve();
  });
