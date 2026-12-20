/**
 * Order book rules, kept free of screens and storage so they are easy to test:
 * merging an imported file, clearing old collected orders, searching, and
 * reading a shared order file safely.
 */
import type { Order, OrderKind, OrderStatus } from '../../core/orders';

/** Collected orders are removed this long after pickup. */
export const KEEP_COLLECTED_MS = 90 * 24 * 3600 * 1000;
/** Staff mode locks after this long without a tap. */
export const IDLE_LOCK_MS = 60 * 60 * 1000;

export const shouldLock = (lastActive: number, now: number) => now - lastActive >= IDLE_LOCK_MS;

/** Orders still worth keeping: everything except collected ones older than 90 days. */
export const keep = (orders: Order[], now: number) =>
  orders.filter((o) => !(o.status == 'collected' && now - o.statusAt > KEEP_COLLECTED_MS));

export type MergeResult = { orders: Order[]; added: number; updated: number; same: number };

/**
 * Add imported orders to ours. Same order number: the one whose status changed
 * last wins, so sharing again passes on "Ready" or "Collected".
 */
export function merge(ours: Order[], incoming: Order[]): MergeResult {
  const by = new Map(ours.map((o) => [o.no, o]));
  let added = 0,
    updated = 0,
    same = 0;
  for (const o of incoming) {
    const have = by.get(o.no);
    if (!have) {
      by.set(o.no, o);
      added++;
    } else if (o.statusAt > have.statusAt) {
      by.set(o.no, o);
      updated++;
    } else same++;
  }
  return { orders: newestFirst([...by.values()]), added, updated, same };
}

export const newestFirst = (orders: Order[]) => [...orders].sort((a, b) => b.at - a.at);

/** Match order number, customer name or phone (digits only for phones). */
export function search(orders: Order[], q: string): Order[] {
  q = q.trim().toLowerCase();
  if (!q) return orders;
  const digits = q.replace(/\D/g, '');
  return orders.filter(
    (o) =>
      o.no.toLowerCase().includes(q) ||
      o.name.toLowerCase().includes(q) ||
      (digits.length >= 3 && o.phone.replace(/\D/g, '').includes(digits)),
  );
}

/* ---------- shared order files ---------- */

const FILE_TAG = 'synly-orders';

/** The text inside a shared order file. */
export const toFile = (orders: Order[]) => JSON.stringify({ app: FILE_TAG, v: 1, orders });

const KINDS: OrderKind[] = ['stamp', 'tag'];
const STATUSES: OrderStatus[] = ['received', 'ready', 'collected'];
const str = (v: unknown, max: number) => (typeof v == 'string' ? v.slice(0, max) : '');
const time = (v: unknown) => (typeof v == 'number' && isFinite(v) && v > 0 ? v : 0);

/**
 * Read a shared order file. Anything odd is dropped rather than trusted:
 * the file came through WhatsApp and could have been edited.
 */
export function fromFile(text: string): Order[] {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  if (!data || data.app !== FILE_TAG || !Array.isArray(data.orders)) return [];
  const out: Order[] = [];
  for (const o of data.orders) {
    if (!o || typeof o != 'object') continue;
    const no = str(o.no, 20);
    if (!/^[A-Z]{2,6}\d{6}$/.test(no) || !KINDS.includes(o.kind)) continue;
    const thumb = str(o.thumb, 200_000);
    out.push({
      no,
      kind: o.kind,
      at: time(o.at),
      name: str(o.name, 60),
      phone: str(o.phone, 20),
      cashier: str(o.cashier, 40),
      summary: str(o.summary, 2000),
      thumb: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(thumb) ? thumb : '',
      status: STATUSES.includes(o.status) ? o.status : 'received',
      statusAt: time(o.statusAt),
    });
  }
  return out;
}
