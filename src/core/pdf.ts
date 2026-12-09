/**
 * A tiny PDF writer: every page is one JPEG picture.
 *
 * Small and fast enough to run on any phone, with no library to download.
 * Sizes on the page are in points (1 pt = 1/72 inch).
 */
import { toBlob } from './image';

/** One page of a PDF. */
export type PdfPage = {
  /** The JPEG bytes. */
  jpg: Uint8Array;
  /** Picture size in pixels. */
  w: number;
  h: number;
  /** Page size in points. */
  pw: number;
  ph: number;
  /** Where the picture goes on the page, in points (from the bottom-left corner). */
  x: number;
  y: number;
  dw: number;
  dh: number;
};

/** A4 size in points. */
export const A4W = 595.28,
  A4H = 841.89;

export function buildPdf(pages: PdfPage[]): Blob {
  const enc = new TextEncoder(),
    parts: Uint8Array[] = [],
    offsets: number[] = [],
    num = (v: number) => (+v).toFixed(2);
  let len = 0;
  const add = (d: string | Uint8Array) => {
    const b = typeof d == 'string' ? enc.encode(d) : d;
    parts.push(b);
    len += b.length;
  };
  const obj = (n: number, body: string) => {
    offsets[n] = len;
    add(`${n} 0 obj\n${body}\nendobj\n`);
  };
  add('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Kids[${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]/Count ${pages.length}>>`);
  // each page uses 3 objects: the page, its picture, and the drawing command
  pages.forEach((p, i) => {
    const o = 3 + i * 3;
    obj(
      o,
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${num(p.pw)} ${num(p.ph)}]/Resources<</XObject<</I ${o + 1} 0 R>>>>/Contents ${o + 2} 0 R>>`,
    );
    offsets[o + 1] = len;
    add(
      `${o + 1} 0 obj\n<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpg.length}>>\nstream\n`,
    );
    add(p.jpg);
    add('\nendstream\nendobj\n');
    const draw = `q ${num(p.dw)} 0 0 ${num(p.dh)} ${num(p.x)} ${num(p.y)} cm /I Do Q`;
    obj(o + 2, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
  });
  const count = 3 + pages.length * 3,
    xref = len;
  let t = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) t += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  add(t + `trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

/** A one-page PDF of the canvas, filling a page of the given size in mm. */
export async function pdfOf(c: HTMLCanvasElement, wmm: number, hmm: number, quality = 0.95): Promise<Blob> {
  const pw = (wmm * 72) / 25.4,
    ph = (hmm * 72) / 25.4;
  const jpg = new Uint8Array(await (await toBlob(c, quality)).arrayBuffer());
  return buildPdf([{ jpg, w: c.width, h: c.height, pw, ph, x: 0, y: 0, dw: pw, dh: ph }]);
}
