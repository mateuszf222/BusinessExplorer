import { Component, ElementRef, afterRenderEffect, computed, inject, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { criterionColor } from '../../core/colors';
import { DecisionState } from '../../core/decision-state';
import { ScoredCountry } from '../../core/models';
import { formatValue } from '../../core/ranking';

const WIDTH = 460;
const ROW = 22;
const MARGIN = { top: 22, right: 40, bottom: 8, left: 104 };

/**
 * Ranking – który kraj wygrywa i dzięki którym kryteriom?
 * Poziome słupki skumulowane: długość = wynik, segmenty = wkład kryteriów (w_i · s_i / Σw).
 */
@Component({
  selector: 'app-ranking-chart',
  templateUrl: './ranking-chart.html',
  styleUrl: './ranking-chart.css',
})
export class RankingChart {
  protected readonly state = inject(DecisionState);
  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('chart');
  private readonly tooltip = viewChild.required<ElementRef<HTMLDivElement>>('tooltip');

  protected readonly ranked = computed(() => this.state.ranking().filter((c) => c.rank != null));
  protected readonly legend = computed(() =>
    this.state.activeCriteria().map((c) => ({ c, color: criterionColor(c, this.state.criteria()) })),
  );
  protected readonly height = computed(() => MARGIN.top + MARGIN.bottom + Math.max(this.ranked().length, 1) * ROW);
  protected readonly viewBox = computed(() => `0 0 ${WIDTH} ${this.height()}`);

  constructor() {
    afterRenderEffect(() => this.render());
    afterRenderEffect(() => this.highlight());
  }

  private render(): void {
    const rows = this.ranked();
    const active = this.state.activeCriteria();
    const criteria = this.state.criteria();
    const svg = d3.select(this.svg().nativeElement);
    svg.selectAll('*').remove();
    if (rows.length === 0) return;

    const x = d3.scaleLinear().domain([0, 1]).range([MARGIN.left, WIDTH - MARGIN.right]);
    const y = (i: number) => MARGIN.top + i * ROW;

    svg
      .append('g')
      .attr('class', 'axis')
      .attr('transform', `translate(0, ${MARGIN.top - 4})`)
      .call(d3.axisTop(x).ticks(5).tickFormat((d) => String(Math.round(Number(d) * 100))).tickSize(-(rows.length * ROW)))
      .call((g) => g.select('.domain').remove());

    const row = svg
      .append('g')
      .selectAll<SVGGElement, ScoredCountry>('g.row')
      .data(rows, (d) => d.geo)
      .join('g')
      .attr('class', 'row')
      .attr('data-geo', (d) => d.geo)
      .attr('transform', (_d, i) => `translate(0, ${y(i)})`)
      .on('click', (_e, d) => this.state.focus(d.geo))
      .on('mouseenter', (_e, d) => this.state.hover(d.geo))
      .on('mouseleave', () => {
        this.state.hover(null);
        this.tooltip().nativeElement.hidden = true;
      });

    row
      .append('rect')
      .attr('class', 'row-bg')
      .attr('x', 0)
      .attr('width', WIDTH)
      .attr('height', ROW);

    row
      .append('text')
      .attr('class', 'label')
      .attr('x', MARGIN.left - 6)
      .attr('y', ROW / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .text((d) => `${d.rank}. ${d.name}${d.incomplete ? ' *' : ''}`);

    row.each((d, i, nodes) => {
      let offset = 0;
      const g = d3.select(nodes[i]);
      for (const c of active) {
        const value = d.contributions[c.id];
        if (value == null) continue;
        g.append('rect')
          .attr('class', 'segment')
          .attr('x', x(offset))
          .attr('y', 3)
          .attr('width', Math.max(0, x(offset + value) - x(offset)))
          .attr('height', ROW - 6)
          .attr('fill', criterionColor(c, criteria))
          .on('mousemove', (event: MouseEvent) => {
            const raw = this.state.countries().find((k) => k.geo === d.geo)?.values[c.id];
            this.showTooltip(
              event,
              `<strong>${d.name}</strong> – ${c.label}<br>` +
                `Wartość: ${formatValue(raw, c)}<br>` +
                `Ocena znormalizowana: ${Math.round((d.normalized[c.id] ?? 0) * 100)}/100<br>` +
                `Wkład w wynik: ${(value * 100).toFixed(1)} pkt`,
            );
          });
        offset += value;
      }
      g.append('text')
        .attr('class', 'score')
        .attr('x', x(offset) + 4)
        .attr('y', ROW / 2)
        .attr('dy', '0.35em')
        .text(Math.round((d.score ?? 0) * 100));
    });
  }

  private highlight(): void {
    const focused = this.state.focusedGeo();
    const hovered = this.state.hoveredGeo();
    this.ranked();
    d3.select(this.svg().nativeElement)
      .selectAll<SVGGElement, unknown>('g.row')
      .classed('focused', function () {
        return this.getAttribute('data-geo') === focused;
      })
      .classed('hovered', function () {
        return this.getAttribute('data-geo') === hovered;
      });
  }

  private showTooltip(event: MouseEvent, html: string): void {
    const tip = this.tooltip().nativeElement;
    tip.innerHTML = html;
    tip.hidden = false;
    const host = this.svg().nativeElement.parentElement!.getBoundingClientRect();
    tip.style.left = `${event.clientX - host.left + 12}px`;
    tip.style.top = `${event.clientY - host.top + 12}px`;
  }
}
