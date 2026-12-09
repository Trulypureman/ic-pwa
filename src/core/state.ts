/**
 * The few values that several features change.
 *
 * Most data lives inside its own feature folder. Only values that more than
 * one module writes are kept here, so it is easy to see who changes them.
 */
export const state = {
  /** True while a long job runs (making a PDF, unlocking…). Buttons are disabled meanwhile. */
  busy: false,
  /** The cropped picture used on the A5 QR poster (or null when empty). */
  qimg: null as HTMLCanvasElement | null,
  /** The original picture and crop box behind `qimg`, so the crop can be edited again. */
  qsrc: null as { img: HTMLCanvasElement; st: { x: number; y: number; w: number; h: number } } | null,
};
