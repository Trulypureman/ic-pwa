import { describe, expect, it } from 'vitest';
import { MODELS, fitting, modelLabel } from '../../src/features/stamp/models';

describe('stamp models', () => {
  it('suggests rectangle models with room for the lines, smallest first', () => {
    const three = fitting('rect', 3).map((m) => m.name);
    expect(three[0]).toBe('Shiny S-842');
    expect(three).not.toContain('Trodat Printy 4910');
    expect(fitting('rect', 6).map((m) => m.name)).toEqual(['Shiny S-845', 'Trodat Printy 4915']);
    expect(fitting('rect', 7)).toEqual([]);
  });
  it('round stamps get the round models; combination and empty designs get none', () => {
    expect(fitting('round', 0).every((m) => m.shape == 'round')).toBe(true);
    expect(fitting('combo', 3)).toEqual([]);
    expect(fitting('rect', 0)).toEqual([]);
  });
  it('labels fit in the 40-character Model box', () => {
    for (const m of MODELS) expect(modelLabel(m).length).toBeLessThanOrEqual(40);
    expect(modelLabel(MODELS.find((m) => m.name == 'Shiny R-532')!)).toBe('Shiny R-532 (Ø 32 mm)');
  });
});
