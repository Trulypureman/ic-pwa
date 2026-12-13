/**
 * Name label sheets: the common A4 sticker sheet layouts, and where each
 * label sits on the page (in millimetres from the top-left corner of the A4).
 *
 * Sizes follow the widely copied Avery-style layouts that most local sticker
 * brands also use. Check the label size printed on the sticker pack.
 */

export type Sheet = {
  /** Labels per sheet; also the id used in the screen's radio buttons. */
  n: number;
  cols: number;
  rows: number;
  /** One label, in mm. */
  w: number;
  h: number;
  /** Page margin to the first label, in mm. */
  top: number;
  left: number;
  /** Space between labels, in mm. */
  gapX: number;
  gapY: number;
};

export const SHEETS: Sheet[] = [
  { n: 14, cols: 2, rows: 7, w: 99.1, h: 38.1, top: 15.1, left: 4.7, gapX: 2.5, gapY: 0 },
  { n: 21, cols: 3, rows: 7, w: 63.5, h: 38.1, top: 15.1, left: 7.2, gapX: 2.5, gapY: 0 },
  { n: 24, cols: 3, rows: 8, w: 63.5, h: 33.9, top: 12.9, left: 7.2, gapX: 2.5, gapY: 0 },
  { n: 40, cols: 4, rows: 10, w: 45.7, h: 25.4, top: 21.5, left: 9.7, gapX: 2.6, gapY: 0 },
  { n: 65, cols: 5, rows: 13, w: 38.1, h: 21.2, top: 10.7, left: 4.7, gapX: 2.5, gapY: 0 },
];

export const sheetOf = (n: number): Sheet => SHEETS.find((s) => s.n === n) ?? SHEETS[1];

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Every label on the sheet, row by row, in mm.
 * `dx` / `dy` shift the whole print to make up for a printer that is slightly off.
 */
export function labelRects(s: Sheet, dx = 0, dy = 0): Rect[] {
  const out: Rect[] = [];
  for (let r = 0; r < s.rows; r++)
    for (let c = 0; c < s.cols; c++)
      out.push({
        x: s.left + c * (s.w + s.gapX) + dx,
        y: s.top + r * (s.h + s.gapY) + dy,
        w: s.w,
        h: s.h,
      });
  return out;
}
