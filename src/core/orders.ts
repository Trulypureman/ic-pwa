/**
 * Booking orders (stamps, name tags) as data, so the staff order book can keep
 * them without the booking screens knowing about it. Bookings call
 * orderCreated(); the order book listens with onOrderCreated().
 */

export type OrderKind = 'stamp' | 'tag';
export type OrderStatus = 'received' | 'ready' | 'collected';

export type Order = {
  /** Order number, e.g. STMP483920. Unique: used to skip duplicates on import. */
  no: string;
  kind: OrderKind;
  /** When it was submitted (ms since 1970). */
  at: number;
  name: string;
  phone: string;
  cashier: string;
  /** One line per item, e.g. "Rectangle · Self-ink · Blue ink · model S-844 · SYNLY TRADING". */
  summary: string;
  /** Small JPEG preview as a data: URL. */
  thumb: string;
  status: OrderStatus;
  /** When the status last changed (ms). The newer one wins on import. */
  statusAt: number;
};

/** What a booking screen sends: the order book adds the status. */
export type NewOrder = Omit<Order, 'status' | 'statusAt'>;

const listeners: Array<(o: NewOrder) => void> = [];
export function onOrderCreated(fn: (o: NewOrder) => void): void {
  listeners.push(fn);
}
export function orderCreated(o: NewOrder): void {
  for (const fn of listeners) fn(o);
}
