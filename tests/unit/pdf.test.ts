import { describe, expect, it } from 'vitest';
import { A4H, A4W, buildPdf } from '../../src/core/pdf';

// smallest valid JPEG header bytes are enough: the writer only embeds them
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const page = { jpg, w: 10, h: 10, pw: A4W, ph: A4H, x: 0, y: 0, dw: A4W, dh: A4H };

describe('buildPdf', () => {
  it('writes a PDF with one page per picture and a correct cross-reference table', async () => {
    const text = new TextDecoder('latin1').decode(await buildPdf([page, page]).arrayBuffer());
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    // every xref offset must point at "<n> 0 obj"
    const xref = text.slice(text.indexOf('xref'));
    const offsets = [...xref.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => +m[1]);
    expect(offsets).toHaveLength(3 + 2 * 3 - 1);
    offsets.forEach((off, i) => expect(text.slice(off, off + 12)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
  });
});
