import { maskPhone } from './mask';

describe('maskPhone', () => {
  it('masque tout sauf les trois derniers chiffres', () => {
    expect(maskPhone('22345678')).toBe('+216 •• ••• 678');
    expect(maskPhone('+216 98 765 432')).toBe('+216 •• ••• 432');
  });

  it('complète par des points quand il manque des chiffres', () => {
    expect(maskPhone('12')).toBe('+216 •• ••• •12');
    expect(maskPhone('')).toBe('+216 •• ••• •••');
  });
});
