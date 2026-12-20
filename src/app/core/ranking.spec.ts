import { CountryRecord, CriterionMeta } from './models';
import { describeReason, explain, normalize, rankCountries } from './ranking';

const crit = (id: string, direction: 'max' | 'min', rankable = true): CriterionMeta => ({
  id,
  label: id,
  unit: 'u',
  direction,
  group: 'koszty',
  source: 'test',
  year: 2025,
  description: '',
  rankable,
});

const criteria = [crit('talent', 'max'), crit('cost', 'min'), crit('info', 'min', false)];

// Dane testowe: proste liczby, żeby wynik dało się policzyć ręcznie.
const countries: CountryRecord[] = [
  { geo: 'AA', name: 'Alfa', values: { talent: 10, cost: 50, info: 1 } },
  { geo: 'BB', name: 'Beta', values: { talent: 4, cost: 20, info: 2 } },
  { geo: 'CC', name: 'Gamma', values: { talent: 6, cost: 30, info: 3 } },
  { geo: 'DD', name: 'Delta', values: { talent: null, cost: 40, info: 4 } },
];

describe('normalize', () => {
  const n = normalize(countries, criteria);

  it('kryterium max – najlepszy kraj ma 1, najgorszy 0', () => {
    expect(n.get('AA')!['talent']).toBe(1);
    expect(n.get('BB')!['talent']).toBe(0);
    expect(n.get('CC')!['talent']).toBeCloseTo(1 / 3);
  });

  it('kryterium min – odwrócony kierunek', () => {
    expect(n.get('BB')!['cost']).toBe(1); // najtańszy
    expect(n.get('AA')!['cost']).toBe(0); // najdroższy
    expect(n.get('CC')!['cost']).toBeCloseTo(2 / 3);
  });

  it('brak wartości zostaje null, a nie 0', () => {
    expect(n.get('DD')!['talent']).toBeNull();
  });

  it('max = min nie daje NaN', () => {
    const same = countries.map((c) => ({ ...c, values: { ...c.values, cost: 10 } }));
    expect(normalize(same, criteria).get('AA')!['cost']).toBe(1);
  });
});

describe('rankCountries', () => {
  const weights = { talent: 3, cost: 1 };

  it('ręczne przeliczenie wyniku dwóch krajów', () => {
    const r = rankCountries(countries, criteria, weights, [], null);
    const alfa = r.find((c) => c.geo === 'AA')!;
    const gamma = r.find((c) => c.geo === 'CC')!;
    // Alfa: (3·1 + 1·0) / 4 = 0,75
    expect(alfa.score).toBeCloseTo(0.75);
    // Gamma: (3·1/3 + 1·2/3) / 4 = (1 + 0,6667) / 4 = 0,4167
    expect(gamma.score).toBeCloseTo(5 / 12);
    expect(alfa.rank).toBe(1);
  });

  it('brak wartości – kraj oznaczony incomplete, wagi przeskalowane', () => {
    const delta = rankCountries(countries, criteria, weights, [], null).find((c) => c.geo === 'DD')!;
    // tylko cost: s = (50 − 40) / 30 = 1/3, waga 1 / 1
    expect(delta.score).toBeCloseTo(1 / 3);
    expect(delta.incomplete).toBe(true);
  });

  it('łączne filtry MIN/MAX odrzucają kraj z podaniem powodu', () => {
    const r = rankCountries(
      countries,
      criteria,
      weights,
      [
        { criterionId: 'talent', min: 5, max: null },
        { criterionId: 'cost', min: null, max: 45 },
      ],
      null,
    );
    expect(r.filter((c) => c.passes).map((c) => c.geo)).toEqual(['CC']);
    expect(r.find((c) => c.geo === 'AA')!.reasons[0]).toMatchObject({ kind: 'max', value: 50, limit: 45 });
    expect(r.find((c) => c.geo === 'BB')!.reasons[0]).toMatchObject({ kind: 'min', value: 4, limit: 5 });
    expect(r.find((c) => c.geo === 'DD')!.reasons[0].kind).toBe('missing');
  });

  it('brak wyników przy sprzecznych progach', () => {
    const r = rankCountries(countries, criteria, weights, [{ criterionId: 'cost', min: 100, max: 10 }], null);
    expect(r.some((c) => c.passes)).toBe(false);
    expect(r.every((c) => c.rank === null)).toBe(true);
  });

  it('kraje spoza wyboru są odrzucone, ale nie zmieniają normalizacji', () => {
    const r = rankCountries(countries, criteria, weights, [], new Set(['AA', 'CC']));
    expect(r.find((c) => c.geo === 'BB')!.reasons[0].kind).toBe('not-selected');
    expect(r.find((c) => c.geo === 'CC')!.score).toBeCloseTo(5 / 12);
  });

  it('kryterium nierankingowe nie wpływa na wynik', () => {
    const r = rankCountries(countries, criteria, { ...weights, info: 100 }, [], null);
    expect(r.find((c) => c.geo === 'AA')!.score).toBeCloseTo(0.75);
  });
});

describe('opisy', () => {
  it('powód odrzucenia z wartością i progiem', () => {
    expect(describeReason({ criterionId: 'cost', kind: 'max', value: 50, limit: 45 }, criteria)).toBe(
      'cost: 50 u > MAX 45 u',
    );
  });

  it('wyjaśnienie wskazuje mocne i słabe strony', () => {
    const weights = { talent: 3, cost: 1 };
    const alfa = rankCountries(countries, criteria, weights, [], null).find((c) => c.geo === 'AA')!;
    const text = explain(alfa, criteria, weights);
    expect(text).toContain('Podnoszą: talent');
    expect(text).toContain('Obniżają: cost');
  });
});
