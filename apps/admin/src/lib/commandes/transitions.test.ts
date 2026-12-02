import { allowedTransitions, needsReason } from './transitions';

describe('allowedTransitions', () => {
  it('confirme une commande en attente ou l’annule', () => {
    expect(allowedTransitions('PENDING')).toEqual([
      { to: 'CONFIRMED', label: 'Confirmer' },
      { to: 'CANCELLED', label: 'Annuler', destructive: true },
    ]);
  });

  it('suit le parcours de préparation', () => {
    expect(allowedTransitions('CONFIRMED').map((item) => item.to)).toEqual([
      'PREPARING',
      'CANCELLED',
    ]);
    expect(allowedTransitions('PREPARING').map((item) => item.to)).toEqual([
      'SHIPPED',
      'CANCELLED',
    ]);
  });

  it('livre ou retourne une commande expédiée', () => {
    expect(allowedTransitions('SHIPPED')).toEqual([
      { to: 'DELIVERED', label: 'Marquer livrée' },
      {
        to: 'RETURNED',
        label: 'Enregistrer un retour',
        destructive: true,
      },
    ]);
    expect(allowedTransitions('DELIVERED').map((item) => item.to)).toEqual([
      'RETURNED',
    ]);
  });

  it('ne propose plus rien après une annulation ou un retour', () => {
    expect(allowedTransitions('CANCELLED')).toEqual([]);
    expect(allowedTransitions('RETURNED')).toEqual([]);
  });

  it('exige un motif seulement pour une annulation ou un retour', () => {
    expect(needsReason('CANCELLED')).toBe(true);
    expect(needsReason('RETURNED')).toBe(true);
    expect(needsReason('CONFIRMED')).toBe(false);
    expect(needsReason('DELIVERED')).toBe(false);
  });
});
