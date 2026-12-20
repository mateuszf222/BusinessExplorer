import { DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import * as d3 from 'd3';
import { criterionColor } from '../../core/colors';
import { DecisionState } from '../../core/decision-state';
import { CriterionMeta } from '../../core/models';
import { explain, formatValue } from '../../core/ranking';

const FLAG_LABELS: Record<string, string> = {
  p: 'dane wstępne',
  e: 'szacunek',
  b: 'przerwa w szeregu',
  d: 'inna definicja',
};

interface CardRow {
  c: CriterionMeta;
  color: string;
  value: string;
  /** Ocena 0–100 (1 = najlepszy w UE27) albo null przy braku danych. */
  score: number | null;
  median: number | null;
  weightShare: number;
  flag: string | null;
}

/**
 * Karta kraju – jak wygląda profil wybranego kraju na tle mediany UE?
 * Poziome słupki ocen znormalizowanych (długość na wspólnej skali – czytelniejsza niż radar).
 */
@Component({
  selector: 'app-country-card',
  imports: [DecimalPipe],
  templateUrl: './country-card.html',
  styleUrl: './country-card.css',
})
export class CountryCard {
  protected readonly state = inject(DecisionState);
  protected readonly formatValue = formatValue;

  /** Kliknięty kraj, a gdy nic nie wybrano – lider rankingu. */
  protected readonly shown = computed(
    () => this.state.focused() ?? this.state.ranking().find((c) => c.rank === 1) ?? null,
  );
  protected readonly isDefault = computed(() => this.state.focused() == null && this.shown() != null);
  protected readonly record = computed(() => this.state.countries().find((c) => c.geo === this.shown()?.geo));
  protected readonly explanation = computed(() => {
    const s = this.shown();
    return s ? explain(s, this.state.criteria(), this.state.weights()) : '';
  });

  /** Mediana UE27 ocen znormalizowanych dla każdego kryterium. */
  private readonly medians = computed(() => {
    const ranking = this.state.ranking();
    const medians: Record<string, number | null> = {};
    for (const c of this.state.criteria().filter((k) => k.rankable)) {
      const values = ranking.map((r) => r.normalized[c.id]).filter((v): v is number => v != null);
      medians[c.id] = d3.median(values) ?? null;
    }
    return medians;
  });

  protected readonly rows = computed<CardRow[]>(() => {
    const shown = this.shown();
    const record = this.record();
    if (!shown || !record) return [];
    const criteria = this.state.criteria();
    const weights = this.state.weights();
    const sum = this.state.activeCriteria().reduce((s, c) => s + weights[c.id], 0);
    return criteria
      .filter((c) => c.rankable)
      .map((c) => {
        const s = shown.normalized[c.id];
        const m = this.medians()[c.id];
        const flag = record.flags?.[c.id];
        return {
          c,
          color: criterionColor(c, criteria),
          value: formatValue(record.values[c.id], c),
          score: s == null ? null : Math.round(s * 100),
          median: m == null ? null : Math.round(m * 100),
          weightShare: sum > 0 ? (weights[c.id] ?? 0) / sum : 0,
          flag: flag ? flag.split('').map((f) => FLAG_LABELS[f] ?? f).join(', ') : null,
        };
      })
      .sort((a, b) => b.weightShare - a.weightShare);
  });

  protected readonly infoCriteria = computed(() => this.state.criteria().filter((c) => !c.rankable));
}
