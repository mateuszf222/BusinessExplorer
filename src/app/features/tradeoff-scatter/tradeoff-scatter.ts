import { Component, ElementRef, afterRenderEffect, computed, inject, signal, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { DecisionState } from '../../core/decision-state';
import { CountryRecord } from '../../core/models';
import { describeReason, formatValue } from '../../core/ranking';

const WIDTH = 460;
const HEIGHT = 340;
const MARGIN = { top: 12, right: 16, bottom: 40, left: 52 };

/**
 * Kompromisy – co zyskuję, a co tracę, wybierając tańszą lokalizację?
 * Scatter dwóch wskaźników; wielkość = ludność, kolor = spełnia warunki, linie = mediana UE27.
 */
@Component({
  selector: 'app-tradeoff-scatter',
  templateUrl: './tradeoff-scatter.html',
  styleUrl: './tradeoff-scatter.css',
})
export class TradeoffScatter {
  protected readonly state = inject(DecisionState);
  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('chart');
  private readonly tooltip = viewChild.required<ElementRef<HTMLDivElement>>('tooltip');

  protected readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;
  private readonly xChoice = signal<string | null>(null);
  private readonly yChoice = signal<string | null>(null);

  /** Domyślnie: koszt pracy właściwy dla profilu vs najważniejsze kryterium „więcej = lepiej”. */
  protected readonly xId = computed(() => {
    if (this.xChoice()) return this.xChoice()!;
    return (this.state.weights()['labour_cost_it'] ?? 0) > 0 ? 'labour_cost_it' : 'labour_cost_total';
  });
  protected readonly yId = computed(() => {
    if (this.yChoice()) return this.yChoice()!;
    const weights = this.state.weights();
    const best = this.state
      .activeCriteria()
      .filter((c) => c.direction === 'max')
      .sort((a, b) => weights[b.id] - weights[a.id])[0];
    return best?.id ?? 'gdp_pc_pps';
  });
  protected readonly xCrit = computed(() => this.state.criteria().find((c) => c.id === this.xId()));
  protected readonly yCrit = computed(() => this.state.criteria().find((c) => c.id === this.yId()));

  /** Kraje pominięte na wykresie z powodu braku danych na jednej z osi. */
  protected readonly omitted = computed(() =>
    this.state
      .countries()
      .filter((c) => c.values[this.xId()] == null || c.values[this.yId()] == null)
      .map((c) => c.name),
  );

  constructor() {
    afterRenderEffect(() => this.render());
    afterRenderEffect(() => this.highlight());
  }

  protected onAxis(axis: 'x' | 'y', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    (axis === 'x' ? this.xChoice : this.yChoice).set(value);
  }

  private render(): void {
    const xc = this.xCrit();
    const yc = this.yCrit();
    const countries = this.state.countries();
    const passes = new Map(this.state.ranking().map((c) => [c.geo, c]));
    const svg = d3.select(this.svg().nativeElement);
    svg.selectAll('*').remove();
    if (!xc || !yc) return;

    const points = countries.filter((c) => c.values[xc.id] != null && c.values[yc.id] != null);
    const xv = (c: CountryRecord) => c.values[xc.id]!;
    const yv = (c: CountryRecord) => c.values[yc.id]!;
    const x = d3.scaleLinear().domain(d3.extent(points, xv) as [number, number]).nice().range([MARGIN.left, WIDTH - MARGIN.right]);
    const y = d3.scaleLinear().domain(d3.extent(points, yv) as [number, number]).nice().range([HEIGHT - MARGIN.bottom, MARGIN.top]);
    const pop = d3.scaleSqrt().domain([0, d3.max(countries, (c) => c.values['population'] ?? 0) ?? 1]).range([2, 16]);

    const tickFormat = (v: d3.NumberValue) => d3.format('~s')(Number(v));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0, ${HEIGHT - MARGIN.bottom})`).call(d3.axisBottom(x).ticks(6).tickFormat(tickFormat));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${MARGIN.left}, 0)`).call(d3.axisLeft(y).ticks(6).tickFormat(tickFormat));
    const arrow = (dir: 'max' | 'min') => (dir === 'max' ? '↑ lepiej' : '↓ lepiej');
    svg.append('text').attr('class', 'axis-label').attr('x', WIDTH - MARGIN.right).attr('y', HEIGHT - 6).attr('text-anchor', 'end').text(`${xc.label} [${xc.unit}] (${arrow(xc.direction)})`);
    svg.append('text').attr('class', 'axis-label').attr('transform', `translate(12, ${MARGIN.top}) rotate(-90)`).attr('text-anchor', 'end').text(`${yc.label} [${yc.unit}] (${arrow(yc.direction)})`);

    // Mediany UE27 dzielą wykres na ćwiartki – ułatwia odczyt kompromisu.
    const mx = d3.median(points, xv)!;
    const my = d3.median(points, yv)!;
    svg.append('line').attr('class', 'median').attr('x1', x(mx)).attr('x2', x(mx)).attr('y1', MARGIN.top).attr('y2', HEIGHT - MARGIN.bottom);
    svg.append('line').attr('class', 'median').attr('x1', MARGIN.left).attr('x2', WIDTH - MARGIN.right).attr('y1', y(my)).attr('y2', y(my));
    svg.append('text').attr('class', 'median-label').attr('x', x(mx) + 3).attr('y', MARGIN.top + 8).text('mediana UE');

    const sorted = [...points].sort((a, b) => (b.values['population'] ?? 0) - (a.values['population'] ?? 0));
    const g = svg
      .append('g')
      .selectAll<SVGGElement, CountryRecord>('g.point')
      .data(sorted, (d) => d.geo)
      .join('g')
      .attr('class', (d) => `point ${passes.get(d.geo)?.passes ? 'pass' : 'fail'}`)
      .attr('data-geo', (d) => d.geo)
      .attr('transform', (d) => `translate(${x(xv(d))}, ${y(yv(d))})`)
      .on('click', (_e, d) => this.state.focus(d.geo))
      .on('mouseenter', (event: MouseEvent, d) => {
        this.state.hover(d.geo);
        this.showTooltip(event, d);
      })
      .on('mouseleave', () => {
        this.state.hover(null);
        this.tooltip().nativeElement.hidden = true;
      });
    g.append('circle').attr('r', (d) => pop(d.values['population'] ?? 0));
    g.append('text').attr('class', 'code').attr('dy', '-0.6em').attr('text-anchor', 'middle').text((d) => d.geo);
  }

  private highlight(): void {
    const focused = this.state.focusedGeo();
    const hovered = this.state.hoveredGeo();
    this.state.ranking();
    this.xId();
    this.yId();
    d3.select(this.svg().nativeElement)
      .selectAll<SVGGElement, unknown>('g.point')
      .classed('focused', function () {
        return this.getAttribute('data-geo') === focused;
      })
      .classed('hovered', function () {
        return this.getAttribute('data-geo') === hovered;
      })
      .filter(function () {
        const geo = this.getAttribute('data-geo');
        return geo === focused || geo === hovered;
      })
      .raise();
  }

  private showTooltip(event: MouseEvent, d: CountryRecord): void {
    const tip = this.tooltip().nativeElement;
    const scored = this.state.ranking().find((c) => c.geo === d.geo);
    const lines = [
      `<strong>${d.name}</strong>`,
      `${this.xCrit()!.label}: ${formatValue(d.values[this.xId()], this.xCrit())}`,
      `${this.yCrit()!.label}: ${formatValue(d.values[this.yId()], this.yCrit())}`,
      `Ludność: ${formatValue(d.values['population'], this.state.criteria().find((c) => c.id === 'population'))}`,
    ];
    if (scored?.rank != null) lines.push(`Pozycja ${scored.rank}`);
    else scored?.reasons.forEach((r) => lines.push(`✕ ${describeReason(r, this.state.criteria())}`));
    tip.innerHTML = lines.join('<br>');
    tip.hidden = false;
    const host = this.svg().nativeElement.parentElement!.getBoundingClientRect();
    tip.style.left = `${event.clientX - host.left + 12}px`;
    tip.style.top = `${event.clientY - host.top + 12}px`;
  }
}
