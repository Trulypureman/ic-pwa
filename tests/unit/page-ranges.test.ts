import { describe, expect, it } from 'vitest';
import { pageList, parsePages } from '../../src/features/pdf-tools/page-ranges';

describe('parsePages', () => {
  it('keeps the order typed', () => expect(parsePages('7, 1-2, 5', 7)).toEqual([7, 1, 2, 5]));
  it('reads open ranges to the end', () => expect(parsePages('5-', 7)).toEqual([5, 6, 7]));
  it('counts down when the range is reversed', () => expect(parsePages('3-1', 5)).toEqual([3, 2, 1]));
  it('accepts spaces as separators', () => expect(parsePages('1 3', 3)).toEqual([1, 3]));
  it('explains pages that do not exist', () =>
    expect(() => parsePages('9', 7)).toThrow('Page 9 does not exist (this PDF has 7 pages)'));
  it('explains bad input', () => expect(() => parsePages('a-b', 7)).toThrow('"a-b" is not a page or range'));
  it('formats for qpdf', () => expect(pageList([7, 1, 2])).toBe('7,1,2'));
});
