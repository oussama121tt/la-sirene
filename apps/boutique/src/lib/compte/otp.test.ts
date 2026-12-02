import { isCompleteOtp, normalizeOtp } from './otp';

describe('normalizeOtp', () => {
  it('garde seulement les chiffres', () => {
    expect(normalizeOtp('12 34-56')).toBe('123456');
    expect(normalizeOtp('abc')).toBe('');
    expect(normalizeOtp('  1 2 3 4 5 6 7 8 ')).toBe('123456');
  });

  it('coupe au-delà de 6 chiffres', () => {
    expect(normalizeOtp('1234567890')).toBe('123456');
  });
});

describe('isCompleteOtp', () => {
  it('accepte exactement 6 chiffres', () => {
    expect(isCompleteOtp('123456')).toBe(true);
  });

  it('refuse tout le reste', () => {
    for (const code of ['', '12345', '1234567', '12345a', ' 123456']) {
      expect(isCompleteOtp(code), code).toBe(false);
    }
  });
});
