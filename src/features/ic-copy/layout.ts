/**
 * Where IC cards go on the A4 page when copying several people at once.
 *
 * One person keeps the original layout (drawn in ic-copy.ts). Two to four
 * people go in a 2-column grid: each person's front above their back, so a
 * family's cards stay together. All numbers are in millimetres.
 */

export const CARD_W = 85.6;
export const CARD_H = 54;
/** Space between a person's front and back (same as the one-person layout). */
export const SIDE_GAP = 12;
const COL_GAP = 10;
const ROW_GAP = 16;
/** Largest size that still fits two columns and two rows on A4. */
export const MULTI_MAX_SCALE = 1.1;

export type Slot = { person: number; side: 0 | 1; x: number; y: number; w: number; h: number };

/**
 * Card positions for `people` (person numbers that have at least one card),
 * at size `k` (1 = real size). `has(person, side)` says whether that card exists.
 */
export function multiLayout(people: number[], k: number, has: (p: number, side: 0 | 1) => boolean): Slot[] {
  k = Math.min(k, MULTI_MAX_SCALE);
  const w = CARD_W * k,
    h = CARD_H * k,
    blockH = 2 * h + SIDE_GAP,
    rows = Math.ceil(people.length / 2),
    totalH = rows * blockH + (rows - 1) * ROW_GAP,
    top = (297 - totalH) / 2,
    out: Slot[] = [];
  people.forEach((p, j) => {
    const row = Math.floor(j / 2),
      inRow = Math.min(2, people.length - row * 2),
      rowW = inRow * w + (inRow - 1) * COL_GAP,
      x = (210 - rowW) / 2 + (j % 2) * (w + COL_GAP),
      y = top + row * (blockH + ROW_GAP);
    for (const side of [0, 1] as const)
      if (has(p, side)) out.push({ person: p, side, x, y: y + side * (h + SIDE_GAP), w, h });
  });
  return out;
}
