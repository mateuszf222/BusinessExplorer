import { CountryRecord, CriterionMeta, RejectionReason, ScoredCountry, Threshold } from './models';

/*
 * Model decyzyjny – czyste funkcje (bez Angulara i D3), testowane w ranking.spec.ts.
 *
 * 1. Filtry: kraj odpada, gdy wartość < MIN, > MAX, brakuje jej dla kryterium z progiem
 *    albo kraj nie jest na liście wybranych. Każdy powód trafia do `reasons`.
 * 2. Normalizacja min–max względem wszystkich krajów zbioru (nie tylko przefiltrowanych),
 *    dzięki czemu wynik kraju nie zmienia się, gdy filtr odrzuci inny kraj:
 *      max: s = (x − min) / (max − min)
 *      min: s = (max − x) / (max − min)
 *    Gdy max = min → s = 1 dla wszystkich (kryterium nie różnicuje krajów).
 * 3. Suma ważona: score = Σ w_i · s_i / Σ w_i po kryteriach z wartością.
 *    Brak wartości → kryterium pomijane (wagi pozostałych się skalują), kraj oznaczony jako `incomplete`.
 */

export type Normalized = Map<string, Record<string, number | null>>;

export function normalize(countries: CountryRecord[], criteria: CriterionMeta[]): Normalized {
  const result: Normalized = new Map(countries.map((c) => [c.geo, {}]));
  for (const crit of criteria) {
    const values = countries.map((c) => c.values[crit.id]).filter((v): v is number => v != null);
    const min = Math.min(...values);
    const max = Math.max(...values);
    for (const c of countries) {
      const x = c.values[crit.id];
      let s: number | null = null;
      if (x != null) {
        if (max === min) s = 1;
        else s = crit.direction === 'max' ? (x - min) / (max - min) : (max - x) / (max - min);
      }
      result.get(c.geo)![crit.id] = s;
    }
  }
  return result;
}

export function filterReasons(
  country: CountryRecord,
  thresholds: Threshold[],
  selectedGeos: ReadonlySet<string> | null,
): RejectionReason[] {
  const reasons: RejectionReason[] = [];
  if (selectedGeos && !selectedGeos.has(country.geo)) {
    reasons.push({ criterionId: '', kind: 'not-selected', value: null, limit: null });
  }
  for (const t of thresholds) {
    if (t.min == null && t.max == null) continue;
    const v = country.values[t.criterionId];
    if (v == null) {
      reasons.push({ criterionId: t.criterionId, kind: 'missing', value: null, limit: null });
    } else if (t.min != null && v < t.min) {
      reasons.push({ criterionId: t.criterionId, kind: 'min', value: v, limit: t.min });
    } else if (t.max != null && v > t.max) {
      reasons.push({ criterionId: t.criterionId, kind: 'max', value: v, limit: t.max });
    }
  }
  return reasons;
}

/** Kryteria biorące udział w rankingu: rankable i z wagą > 0. */
export function activeCriteria(criteria: CriterionMeta[], weights: Record<string, number>): CriterionMeta[] {
  return criteria.filter((c) => c.rankable && (weights[c.id] ?? 0) > 0);
}

export function rankCountries(
  countries: CountryRecord[],
  criteria: CriterionMeta[],
  weights: Record<string, number>,
  thresholds: Threshold[],
  selectedGeos: ReadonlySet<string> | null,
): ScoredCountry[] {
  const active = activeCriteria(criteria, weights);
  const normalized = normalize(countries, criteria.filter((c) => c.rankable));

  const scored: ScoredCountry[] = countries.map((c) => {
    const reasons = filterReasons(c, thresholds, selectedGeos);
    const norm = normalized.get(c.geo)!;
    const available = active.filter((k) => norm[k.id] != null);
    const weightSum = available.reduce((sum, k) => sum + weights[k.id], 0);
    const contributions: Record<string, number> = {};
    for (const k of available) contributions[k.id] = (weights[k.id] * norm[k.id]!) / weightSum;
    const passes = reasons.length === 0;
    const score = passes && weightSum > 0 ? Object.values(contributions).reduce((a, b) => a + b, 0) : null;
    return {
      geo: c.geo,
      name: c.name,
      passes,
      reasons,
      score,
      rank: null,
      contributions: passes ? contributions : {},
      normalized: norm,
      incomplete: available.length < active.length,
    };
  });

  const ranked = scored.filter((c) => c.score != null).sort((a, b) => b.score! - a.score!);
  ranked.forEach((c, i) => (c.rank = i + 1));
  const rest = scored.filter((c) => c.score == null).sort((a, b) => a.name.localeCompare(b.name, 'pl'));
  return [...ranked, ...rest];
}

const numberFormat = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 });

export function formatValue(value: number | null | undefined, crit?: CriterionMeta): string {
  if (value == null) return 'brak danych';
  if (crit?.id === 'population') return `${numberFormat.format(value / 1e6)} mln`;
  return crit ? `${numberFormat.format(value)} ${crit.unit}` : numberFormat.format(value);
}

export function describeReason(reason: RejectionReason, criteria: CriterionMeta[]): string {
  const crit = criteria.find((c) => c.id === reason.criterionId);
  const label = crit?.label ?? reason.criterionId;
  switch (reason.kind) {
    case 'not-selected':
      return 'nie wybrano do porównania';
    case 'missing':
      return `${label}: brak danych przy ustawionym progu`;
    case 'min':
      return `${label}: ${formatValue(reason.value, crit)} < MIN ${formatValue(reason.limit, crit)}`;
    case 'max':
      return `${label}: ${formatValue(reason.value, crit)} > MAX ${formatValue(reason.limit, crit)}`;
  }
}

/** Zdanie wyjaśniające pozycję: mocne strony (s ≥ 0,6) i słabe strony (s ≤ 0,4) wśród aktywnych kryteriów. */
export function explain(
  country: ScoredCountry,
  criteria: CriterionMeta[],
  weights: Record<string, number>,
): string {
  if (!country.passes) {
    return 'Odrzucony: ' + country.reasons.map((r) => describeReason(r, criteria)).join('; ') + '.';
  }
  if (country.score == null) return 'Brak aktywnych kryteriów – ustaw wagi.';
  const active = activeCriteria(criteria, weights)
    .filter((c) => country.normalized[c.id] != null)
    .map((c) => ({ c, s: country.normalized[c.id]!, w: weights[c.id] }));
  // Najpierw kryteria o największej wadze – to one najbardziej przesuwają wynik.
  const byImpact = [...active].sort((a, b) => b.w * Math.abs(b.s - 0.5) - a.w * Math.abs(a.s - 0.5));
  const strengths = byImpact.filter((x) => x.s >= 0.6).slice(0, 2).map((x) => x.c.label);
  const weaknesses = byImpact.filter((x) => x.s <= 0.4).slice(0, 2).map((x) => x.c.label);
  const parts = [`Pozycja ${country.rank}, wynik ${numberFormat.format(country.score * 100)} / 100.`];
  if (strengths.length) parts.push(`Podnoszą: ${strengths.join(', ')}.`);
  if (weaknesses.length) parts.push(`Obniżają: ${weaknesses.join(', ')}.`);
  if (country.incomplete) parts.push('Niepełne dane – brakujące kryteria pominięto, wagi pozostałych przeskalowano.');
  return parts.join(' ');
}
