import {
  formatDayShort,
  periodRange,
  tunisDay,
} from './periods';

const REFERENCE = new Date('2026-12-02T10:00:00Z');

describe('tunisDay', () => {
  it('suit le fuseau de Tunis, pas UTC', () => {
    expect(tunisDay(REFERENCE)).toBe('2026-12-02');
    expect(tunisDay(new Date('2026-12-01T23:30:00Z'))).toBe('2026-12-02');
  });
});

describe('periodRange', () => {
  it('couvre aujourd’hui et la veille', () => {
    expect(periodRange('today', REFERENCE)).toEqual({
      from: '2026-12-02',
      to: '2026-12-02',
      previousFrom: '2026-12-01',
      previousTo: '2026-12-01',
    });
  });

  it('couvre les sept derniers jours, aujourd’hui compris', () => {
    expect(periodRange('7d', REFERENCE)).toEqual({
      from: '2026-11-26',
      to: '2026-12-02',
      previousFrom: '2026-11-19',
      previousTo: '2026-11-25',
    });
  });

  it('couvre les trente derniers jours', () => {
    expect(periodRange('30d', REFERENCE)).toEqual({
      from: '2026-11-03',
      to: '2026-12-02',
      previousFrom: '2026-10-04',
      previousTo: '2026-11-02',
    });
  });

  it('part du premier jour du mois', () => {
    expect(periodRange('month', REFERENCE)).toEqual({
      from: '2026-12-01',
      to: '2026-12-02',
      previousFrom: '2026-11-29',
      previousTo: '2026-11-30',
    });
  });

  it('ne fabrique rien pour une plage personnalisée', () => {
    expect(periodRange('custom', REFERENCE)).toBeNull();
  });
});

describe('formatDayShort', () => {
  it('écrit le jour en abrégé français', () => {
    expect(formatDayShort('2026-12-02')).toBe('mer. 2 déc.');
    expect(formatDayShort('2026-12-01')).toBe('mar. 1 déc.');
  });
});
