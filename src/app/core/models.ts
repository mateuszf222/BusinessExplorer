import type { FeatureCollection } from 'geojson';

/** Kierunek preferencji: 'max' – im więcej, tym lepiej; 'min' – im mniej, tym lepiej. */
export type Direction = 'max' | 'min';

export type CriterionGroup = 'koszty' | 'podatki' | 'kadry' | 'rynek' | 'dynamika' | 'infrastruktura';

/** Opis wskaźnika – public/data/meta.json. */
export interface CriterionMeta {
  id: string;
  label: string;
  unit: string;
  direction: Direction;
  group: CriterionGroup;
  /** Instytucja i kod zbioru, np. "Eurostat lc_lci_lev". Szczegóły w docs/SOURCES.md. */
  source: string;
  /** Rok danych; null dopóki skrypt pobierający go nie uzupełni. */
  year: number | null;
  description: string;
  /** false = wskaźnik tylko informacyjny (np. ustawowa stawka CIT), nie trafia do rankingu. */
  rankable: boolean;
}

/** Jeden kraj – public/data/indicators.json. Brak danych = null, nigdy 0. */
export interface CountryRecord {
  geo: string;
  name: string;
  values: Record<string, number | null>;
  /** Flagi Eurostatu/OECD, np. "p" – wstępne, "e" – szacunek, "b" – przerwa w szeregu. */
  flags?: Record<string, string>;
}

export interface Threshold {
  criterionId: string;
  min: number | null;
  max: number | null;
}

/** Gotowy zestaw preferencji – public/data/profiles.json. */
export interface Profile {
  id: string;
  label: string;
  description: string;
  weights: Record<string, number>;
  thresholds: Threshold[];
}

export interface RejectionReason {
  criterionId: string;
  kind: 'min' | 'max' | 'missing' | 'not-selected';
  value: number | null;
  limit: number | null;
}

export interface ScoredCountry {
  geo: string;
  name: string;
  passes: boolean;
  reasons: RejectionReason[];
  /** Wynik 0–1; null dla odrzuconych. */
  score: number | null;
  rank: number | null;
  /** Wkład kryteriów w wynik: w_i · s_i / Σw. */
  contributions: Record<string, number>;
  /** Wartości znormalizowane 0–1 (1 = najlepszy w UE27) dla kryteriów rankingu. */
  normalized: Record<string, number | null>;
  /** true, gdy część kryteriów rankingu nie ma wartości. */
  incomplete: boolean;
}

export interface Dataset {
  criteria: CriterionMeta[];
  countries: CountryRecord[];
  profiles: Profile[];
  geo: FeatureCollection | null;
}
