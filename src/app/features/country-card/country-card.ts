import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, afterRenderEffect, computed, inject, signal, viewChild } from '@angular/core';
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
  /** Wariant prezentacji – radar to wariant porównawczy (pkt 9), słupki to wariant końcowy. */
  protected readonly variant = signal<'bars' | 'radar'>('bars');
  private readonly radar = viewChild<ElementRef<SVGSVGElement>>('radar');

  constructor() {
    afterRenderEffect(() => this.renderRadar());
  }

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

  /** Radar: osie = kryteria z wagą > 0, promień = ocena 0–100; linia przerywana = mediana UE. */
  private renderRadar(): void {
    const el = this.radar()?.nativeElement;
    const rows = this.rows().filter((r) => r.weightShare > 0);
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();
    if (rows.length < 3) return;

    const width = 460;
    const height = 340;
    const r = 105;
    const g = svg.append('g').attr('transform', `translate(${width / 2}, ${height / 2})`);
    const angle = (i: number) => (i / rows.length) * 2 * Math.PI - Math.PI / 2;
    const point = (i: number, v: number): [number, number] => [
      Math.cos(angle(i)) * (r * v) / 100,
      Math.sin(angle(i)) * (r * v) / 100,
    ];

    for (const level of [25, 50, 75, 100]) {
      g.append('polygon')
        .attr('class', 'grid')
        .attr('points', rows.map((_, i) => point(i, level).join(',')).join(' '));
    }
    rows.forEach((row, i) => {
      const [x, y] = point(i, 100);
      g.append('line').attr('class', 'grid').attr('x1', 0).attr('y1', 0).attr('x2', x).attr('y2', y);
      const [lx, ly] = point(i, 118);
      g.append('text')
        .attr('class', 'axis-label')
        .attr('x', lx)
        .attr('y', ly)
        .attr('text-anchor', Math.abs(lx) < 10 ? 'middle' : lx > 0 ? 'start' : 'end')
        .attr('dy', '0.35em')
        .text(row.c.label.length > 22 ? row.c.label.slice(0, 21) + '…' : row.c.label);
    });
    const polygon = (values: (number | null)[]) => values.map((v, i) => point(i, v ?? 0).join(',')).join(' ');
    g.append('polygon').attr('class', 'median-shape').attr('points', polygon(rows.map((row) => row.median)));
    g.append('polygon').attr('class', 'country-shape').attr('points', polygon(rows.map((row) => row.score)));
  }
}
