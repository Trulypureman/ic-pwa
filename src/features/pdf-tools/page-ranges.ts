/**
 * Page lists typed by people, e.g. "1-3, 5, 8-" (8- means 8 to the end).
 * Kept free of any screen code so it can be unit-tested.
 */

/**
 * Turn "1-3, 5, 8-" into [1, 2, 3, 5, 8, …, total], keeping the order typed.
 * "5-3" counts down. Throws an Error with a friendly message on bad input.
 */
export function parsePages(text: string, total: number): number[] {
  const out: number[] = [];
  for (const part of text.split(/[,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)?(?:-(\d+)?)?$/);
    if (!m) throw new Error(`"${part}" is not a page or range`);
    const from = m[1] ? +m[1] : 1,
      to = part.includes('-') ? (m[2] ? +m[2] : total) : from;
    if (from < 1 || to < 1 || from > total || to > total)
      throw new Error(`Page ${Math.max(from, to)} does not exist (this PDF has ${total} pages)`);
    const step = from <= to ? 1 : -1;
    for (let k = from; step > 0 ? k <= to : k >= to; k += step) out.push(k);
  }
  return out;
}

/** [7, 1, 2] → "7,1,2", the form qpdf expects. */
export const pageList = (pages: number[]): string => pages.join(',');
