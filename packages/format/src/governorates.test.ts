import { GOVERNORATES } from './governorates';

describe('GOVERNORATES', () => {
  it('contient les 24 gouvernorats, sans doublon', () => {
    expect(GOVERNORATES).toHaveLength(24);
    expect(new Set(GOVERNORATES).size).toBe(24);
  });

  it('est trié par ordre alphabétique français', () => {
    const sorted = [...GOVERNORATES].sort((a, b) => a.localeCompare(b, 'fr'));
    expect(GOVERNORATES).toEqual(sorted);
  });

  it('contient les noms accentués attendus', () => {
    expect(GOVERNORATES).toContain('Béja');
    expect(GOVERNORATES).toContain('Gabès');
    expect(GOVERNORATES).toContain('Kébili');
    expect(GOVERNORATES).toContain('Médenine');
    expect(GOVERNORATES).toContain('Le Kef');
    expect(GOVERNORATES).toContain('La Manouba');
  });
});
