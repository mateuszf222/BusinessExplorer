import { CountryRecord, CriterionMeta, ScoredCountry, Threshold } from './models';

/*
 * Model decyzyjny – czyste funkcje (bez Angulara i D3), testowane w ranking.spec.ts.
 *
 * 1. Filtry: kraj odpada, gdy wartość < MIN, > MAX, brakuje jej dla kryterium z progiem
 *    albo kraj nie jest na liście wybranych. Każdy powód trafia do `reasons`.
 * 2. Normalizacja min–max względem wszystkich krajów zbioru (nie tylko przefiltrowanych):
 *      max: s = (x − min) / (max − min)
 *      min: s = (max − x) / (max − min)
 *    Gdy max = min → s = 1 dla wszystkich (brak różnicowania).
 * 3. Suma ważona: score = Σ w_i · s_i / Σ w_i po kryteriach z wartością.
 *    Brak wartości → kryterium pomijane, kraj oznaczony jako `incomplete`.
 *
 * TODO(osoba B): implementacja podczas zajęć zaliczeniowych.
 */

export function normalize(
  countries: CountryRecord[],
  criteria: CriterionMeta[],
): Map<string, Record<string, number | null>> {
  // TODO(osoba B)
  return new Map(countries.map((c) => [c.geo, {}]));
}

export function rankCountries(
  countries: CountryRecord[],
  criteria: CriterionMeta[],
  weights: Record<string, number>,
  thresholds: Threshold[],
  selectedGeos: ReadonlySet<string> | null,
): ScoredCountry[] {
  // TODO(osoba B): filtry → normalize() → suma ważona → sortowanie i numeracja pozycji.
  return countries.map((c) => ({
    geo: c.geo,
    name: c.name,
    passes: true,
    reasons: [],
    score: null,
    rank: null,
    contributions: {},
    incomplete: false,
  }));
}

/** Zdanie wyjaśniające pozycję, np. „Wysoko dzięki: …; obniża: …”. */
export function explain(country: ScoredCountry, criteria: CriterionMeta[]): string {
  // TODO(osoba B)
  return '';
}
