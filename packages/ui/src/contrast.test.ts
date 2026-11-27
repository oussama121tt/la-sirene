// Le texte blanc posé sur un dégradé doit garder un contraste d'au moins 4,5:1.
import { readFileSync } from 'node:fs';

const css = readFileSync('src/tokens.css', 'utf8');

function stops(name: string): number[][] {
  const value = css.match(new RegExp(`${name}: linear-gradient\\(([^;]+)\\);`));
  const colors = value![1].match(/#[0-9a-f]{6}/g)!;
  return colors.map((hex) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
  );
}

function contrastWithWhite(rgb: number[]): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

describe('contraste du texte blanc', () => {
  it('reste d’au moins 4,5:1 sur tout --gradient-brand-text', () => {
    const [from, to] = stops('--gradient-brand-text');
    for (let step = 0; step <= 100; step++) {
      const color = from.map((c, i) => c + ((to[i] - c) * step) / 100);
      expect(contrastWithWhite(color)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('est insuffisant sur le cyan : --gradient-brand reste décoratif', () => {
    expect(contrastWithWhite(stops('--gradient-brand')[2])).toBeLessThan(4.5);
  });
});
