/**
 * Self-inking stamp models the shop sells, with their impression (printed area) sizes.
 *
 * Sizes are from sellers' listings found online (Dec 2026), not yet checked
 * against the boxes in the shop. `check: true` marks the ones with only one
 * source. To correct a size or add a model, edit this list: the cashier's model
 * suggestions and pick list follow it.
 */

export type StampModel = {
  /** Shown to the cashier and printed on the order, e.g. "Shiny S-843". */
  name: string;
  shape: 'rect' | 'round';
  /** Impression size in mm (round: w = h = diameter). */
  w: number;
  h: number;
  /** Most lines of text that fit (rectangles). */
  lines: number;
  /** Size found in one source only: confirm on the box. */
  check?: boolean;
};

export const MODELS: StampModel[] = [
  { name: 'Trodat Printy 4910', shape: 'rect', w: 25, h: 8, lines: 2 },
  { name: 'Shiny S-842', shape: 'rect', w: 38, h: 14, lines: 3 },
  { name: 'Trodat Printy 4911', shape: 'rect', w: 38, h: 14, lines: 4 },
  { name: 'Shiny S-843', shape: 'rect', w: 47, h: 18, lines: 4 },
  { name: 'Trodat Printy 4912', shape: 'rect', w: 47, h: 18, lines: 4 },
  { name: 'Shiny S-844', shape: 'rect', w: 58, h: 22, lines: 5, check: true },
  { name: 'Trodat Printy 4913', shape: 'rect', w: 58, h: 22, lines: 5 },
  { name: 'Shiny S-845', shape: 'rect', w: 70, h: 25, lines: 6 },
  { name: 'Trodat Printy 4915', shape: 'rect', w: 70, h: 25, lines: 6, check: true },
  { name: 'Shiny R-532', shape: 'round', w: 32, h: 32, lines: 0 },
  { name: 'Shiny R-538', shape: 'round', w: 38, h: 38, lines: 0, check: true },
  { name: 'Shiny R-542', shape: 'round', w: 42, h: 42, lines: 0 },
];

/** "38 × 14 mm" or "Ø 32 mm". */
export const sizeText = (m: StampModel) => (m.shape == 'round' ? `Ø ${m.w} mm` : `${m.w} × ${m.h} mm`);

/** What goes into the cashier's Model box (and the order PDF). */
export const modelLabel = (m: StampModel) => `${m.name} (${sizeText(m)})`;

/**
 * Models that suit the design: for a rectangle, those with room for this many
 * lines (smallest first); for a round stamp, every round model. Combination
 * stamps have no suggestions (staff choose the model).
 */
export function fitting(shape: string, lines: number): StampModel[] {
  if (shape == 'round') return MODELS.filter((m) => m.shape == 'round');
  if (shape != 'rect' || lines < 1) return [];
  return MODELS.filter((m) => m.shape == 'rect' && m.lines >= lines).sort((a, b) => a.w * a.h - b.w * b.h);
}
