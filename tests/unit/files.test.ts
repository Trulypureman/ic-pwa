import { describe, expect, it } from 'vitest';
import { fext, isDocx, isImgF, isPdfF, kb } from '../../src/core/files';
import { isEnc } from '../../src/core/qpdf';

const file = (name: string, type = '') => new File(['x'], name, { type });

describe('file checks', () => {
  it('reads extensions', () => expect(fext(file('Scan.JPEG'))).toBe('jpeg'));
  it('spots PDFs by type or name', () => {
    expect(isPdfF(file('a.bin', 'application/pdf'))).toBe(true);
    expect(isPdfF(file('statement.PDF'))).toBe(true);
  });
  it('spots Word files', () => expect(isDocx(file('letter.docx'))).toBe(true));
  it('spots photos without a type (HEIC from iPhones)', () => expect(isImgF(file('IMG_1.heic'))).toBe(true));
  it('formats sizes', () => {
    expect(kb(200)).toBe('1 KB');
    expect(kb(250_000)).toBe('244 KB');
    expect(kb(3 * 1048576)).toBe('3.0 MB');
  });
  it('detects locked PDFs from the trailer', () => {
    const enc = new TextEncoder();
    expect(isEnc(enc.encode('trailer <</Encrypt 5 0 R>>'))).toBe(true);
    expect(isEnc(enc.encode('trailer <</Root 1 0 R>>'))).toBe(false);
  });
});
