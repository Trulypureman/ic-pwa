import { describe, expect, it } from 'vitest';
import { SHEETS, labelRects } from '../../src/features/labels/sheets';
import { multiLayout } from '../../src/features/ic-copy/layout';

const onA4 = (r: { x: number; y: number; w: number; h: number }) =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= 210 && r.y + r.h <= 297;

describe('name label sheets', () => {
  it.each(SHEETS)('$n-label sheet: right count, all on the A4 page, no overlaps', (s) => {
    const rs = labelRects(s);
    expect(rs).toHaveLength(s.n);
    expect(rs.every(onA4)).toBe(true);
    for (let i = 1; i < rs.length; i++) {
      const a = rs[i - 1],
        b = rs[i];
      if (a.y === b.y) expect(b.x).toBeGreaterThanOrEqual(a.x + a.w);
    }
  });
  it('printer shift moves every label', () => {
    const [a] = labelRects(SHEETS[0]),
      [b] = labelRects(SHEETS[0], 1.5, -1);
    expect(b.x - a.x).toBeCloseTo(1.5);
    expect(b.y - a.y).toBeCloseTo(-1);
  });
});

describe('IC copy for several people', () => {
  const all = () => true;
  it.each([2, 3, 4])('%i people at 130%% still fit on A4 without overlapping', (n) => {
    const people = [...Array(n).keys()],
      cards = multiLayout(people, 1.3, all);
    expect(cards).toHaveLength(n * 2);
    expect(cards.every(onA4)).toBe(true);
    for (const a of cards)
      for (const b of cards)
        if (a !== b)
          expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
  });
  it('keeps real size (100%) when asked', () => {
    const [c] = multiLayout([0, 1], 1, all);
    expect(c.w).toBeCloseTo(85.6);
    expect(c.h).toBeCloseTo(54);
  });
  it('skips a missing side but keeps the front above the back', () => {
    const cards = multiLayout([0, 1], 1, (p, side) => !(p === 1 && side === 0));
    expect(cards).toHaveLength(3);
    const back1 = cards.find((c) => c.person === 1)!;
    expect(back1.side).toBe(1);
    expect(back1.y).toBeGreaterThan(cards[0].y);
  });
});
