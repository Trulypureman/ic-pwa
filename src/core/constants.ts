/**
 * Fixed numbers shared by the whole app.
 *
 * Pages are drawn at 300 dots per inch, so 1 mm = 300 / 25.4 pixels.
 */

/** Pixels per millimetre at 300 dpi. */
export const MM = 300 / 25.4;
/** An IC card (85.6 × 54 mm) in pixels at 300 dpi. */
export const CW = 1011;
export const CH = 638;
/** An A4 page (210 × 297 mm) in pixels at 300 dpi. */
export const PW = 2480;
export const PH = 3508;
/** Width ÷ height of an IC card. */
export const R = 1.586;
/** Largest picture side we keep in memory, in pixels. Bigger photos are scaled down. */
export const MAX = 4096;
/** Names of the two IC sides. */
export const NM = ['Front', 'Back'];
/** Synly's WhatsApp number (international format, no +). */
export const WA = '60127664819';
