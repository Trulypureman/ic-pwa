import { describe, expect, it } from 'vitest';
import type { Order } from '../../src/core/orders';
import {
  IDLE_LOCK_MS,
  KEEP_COLLECTED_MS,
  fromFile,
  keep,
  merge,
  search,
  shouldLock,
  toFile,
} from '../../src/features/staff/order-book';

const order = (no: string, extra: Partial<Order> = {}): Order => ({
  no,
  kind: 'stamp',
  at: 1000,
  name: 'Ali bin Abu',
  phone: '012-766 4819',
  cashier: 'Ana',
  summary: 'Rectangle · Regular · Blue ink',
  thumb: '',
  status: 'received',
  statusAt: 1000,
  ...extra,
});

describe('order book', () => {
  it('import adds new orders and skips ones already here', () => {
    const r = merge([order('STMP111111')], [order('STMP111111'), order('NTAGS222222', { kind: 'tag' })]);
    expect(r).toMatchObject({ added: 1, updated: 0, same: 1 });
    expect(r.orders.map((o) => o.no).sort()).toEqual(['NTAGS222222', 'STMP111111']);
  });
  it('the newer status wins, the older one is ignored', () => {
    const ours = [order('STMP111111', { status: 'ready', statusAt: 2000 })];
    expect(merge(ours, [order('STMP111111', { status: 'collected', statusAt: 3000 })]).orders[0].status).toBe(
      'collected',
    );
    expect(merge(ours, [order('STMP111111', { status: 'received', statusAt: 1500 })]).orders[0].status).toBe(
      'ready',
    );
  });
  it('removes collected orders 90 days after pickup, keeps the rest', () => {
    const now = 10 * KEEP_COLLECTED_MS;
    const list = [
      order('STMP000001', { status: 'collected', statusAt: now - KEEP_COLLECTED_MS - 1 }),
      order('STMP000002', { status: 'collected', statusAt: now - 1000 }),
      order('STMP000003', { status: 'ready', statusAt: 1 }),
    ];
    expect(keep(list, now).map((o) => o.no)).toEqual(['STMP000002', 'STMP000003']);
  });
  it('search finds order number, name or phone digits', () => {
    const list = [order('STMP111111'), order('NTAGS222222', { name: 'Mei Ling', phone: '0198887777' })];
    expect(search(list, 'stmp1').map((o) => o.no)).toEqual(['STMP111111']);
    expect(search(list, 'mei').map((o) => o.no)).toEqual(['NTAGS222222']);
    expect(search(list, '766 48').map((o) => o.no)).toEqual(['STMP111111']);
    expect(search(list, '')).toHaveLength(2);
  });
  it('locks after 1 hour without use', () => {
    expect(shouldLock(0, IDLE_LOCK_MS - 1)).toBe(false);
    expect(shouldLock(0, IDLE_LOCK_MS)).toBe(true);
  });
});

describe('shared order files', () => {
  it('round-trips orders', () => {
    const list = [order('STMP111111'), order('NTAGS222222', { kind: 'tag', status: 'ready' })];
    expect(fromFile(toFile(list))).toEqual(list);
  });
  it('ignores other files and bad entries', () => {
    expect(fromFile('not json')).toEqual([]);
    expect(fromFile('{"orders":[]}')).toEqual([]);
    const bad = JSON.stringify({
      app: 'synly-orders',
      v: 1,
      orders: [
        { no: '<img src=x onerror=alert(1)>', kind: 'stamp' },
        { no: 'STMP333333', kind: 'virus' },
        { no: 'STMP444444', kind: 'stamp', status: 'hacked', thumb: 'javascript:alert(1)', name: 5 },
      ],
    });
    const got = fromFile(bad);
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ no: 'STMP444444', status: 'received', thumb: '', name: '' });
  });
});
