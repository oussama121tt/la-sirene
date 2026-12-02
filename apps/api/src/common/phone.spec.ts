import { normalizeTunisianPhone, toE164 } from './phone.js';

describe('numéros tunisiens', () => {
  it.each([
    ['22 345 678', '22345678'],
    ['+216 22 345 678', '22345678'],
    ['0021622345678', '22345678'],
    ['(216) 22-345-678', '22345678'],
  ])('normalise %s', (input, digits) => {
    expect(normalizeTunisianPhone(input)).toBe(digits);
    expect(toE164(input)).toBe(`+216${digits}`);
  });

  it.each([
    '',
    '123',
    '12345678',
    '+33 6 12 34 56 78',
    '22 345 67a',
    '1234567890',
  ])('refuse %s', (input) => {
    expect(normalizeTunisianPhone(input)).toBeNull();
    expect(toE164(input)).toBeNull();
  });
});
