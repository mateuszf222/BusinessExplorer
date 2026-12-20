import { Component, ElementRef, afterRenderEffect, computed, inject, viewChild } from '@angular/core';
import * as d3 from 'd3';
import type { Feature, Geometry } from 'geojson';
import { DecisionState } from '../../core/decision-state';
import { describeReason, formatValue } from '../../core/ranking';

type CountryFeature = Feature<Geometry, { geo: string; name: string; eu27: boolean }>;

const WIDTH = 640;
const HEIGHT = 560;
const LEGEND_HEIGHT = 56;
/** Kraje zbyt małe, by kolor był widoczny – dodatkowo oznaczone kółkiem. */
const SMALL = new Set(['MT', 'LU', 'CY']);
/** Kadr mapy: Europa bez terytoriów zamorskich. */
const FRAME: Geometry = {
  type: 'MultiPoint',
  coordinates: [[-11, 35], [32, 34], [-11, 70], [32, 71]],
};
/** Skala sekwencyjna jednego odcienia; początek przesunięty, by najniższe wartości nie zlewały się z tłem. */
const colorRamp = (t: number) => d3.interpolateBlues(0.15 + 0.85 * t);

/**
 * Mapa wyniku – gdzie w Europie są najlepsze lokalizacje dla mojego profilu?
 * Kartogram wyniku rankingu (lub wybranego wskaźnika), odrzucone kraje kreskowane.
 */
@Component({
  selector: 'app-choropleth-map',
  templateUrl: './choropleth-map.html',
  styleUrl: './choropleth-map.css',
})
export class ChoroplethMap {
  protected readonly state = inject(DecisionState);
  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('chart');
  private readonly tooltip = viewChild.required<ElementRef<HTMLDivElement>>('tooltip');

  protected readonly viewBox = `0 0 ${WIDTH} ${HEIGHT + LEGEND_HEIGHT}`;
  protected readonly metricCriterion = computed(() =>
    this.state.criteria().find((c) => c.id === this.state.mapMetric()),
  );

  constructor() {
    afterRenderEffect(() => this.render());
    afterRenderEffect(() => this.highlight());
  }

  protected onMetricChange(event: Event): void {
    this.state.mapMetric.set((event.target as HTMLSelectElement).value);
  }

  /** Wartość pokazywana kolorem: wynik 0–1 albo surowa wartość wskaźnika. */
  private valueOf(geo: string): number | null {
    const metric = this.state.mapMetric();
    if (metric === 'score') return this.state.ranking().find((c) => c.geo === geo)?.score ?? null;
    return this.state.countries().find((c) => c.geo === geo)?.values[metric] ?? null;
  }

  private render(): void {
    const geo = this.state.dataset()?.geo;
    const ranking = this.state.ranking();
    const metric = this.state.mapMetric();
    const crit = this.metricCriterion();
    if (!geo) return;

    const features = geo.features as CountryFeature[];
    const projection = d3
      .geoAzimuthalEqualArea()
      .rotate([-10, -52])
      .fitExtent([[4, 4], [WIDTH - 4, HEIGHT - 4]], FRAME);
    const path = d3.geoPath(projection);

    const values = features
      .filter((f) => f.properties.eu27)
      .map((f) => this.valueOf(f.properties.geo))
      .filter((v): v is number => v != null);
    const domain: [number, number] = metric === 'score' ? [0, 1] : [d3.min(values) ?? 0, d3.max(values) ?? 1];
    const color = d3.scaleSequential(colorRamp).domain(domain);
    const passes = new Map(ranking.map((c) => [c.geo, c.passes]));

    const svg = d3.select(this.svg().nativeElement);
    svg.selectAll('*').remove();

    const defs = svg.append('defs');
    const hatch = defs
      .append('pattern')
      .attr('id', 'hatch')
      .attr('patternUnits', 'userSpaceOnUse')
      .attr('width', 6)
      .attr('height', 6)
      .attr('patternTransform', 'rotate(45)');
    hatch.append('rect').attr('width', 6).attr('height', 6).attr('fill', 'rgba(255,255,255,0.55)');
    hatch.append('line').attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 6).attr('stroke', '#6b7280').attr('stroke-width', 2);

    const fill = (f: CountryFeature) => {
      if (!f.properties.eu27) return 'var(--map-context)';
      const v = this.valueOf(f.properties.geo);
      return v == null ? 'var(--map-missing)' : color(v);
    };

    const countries = svg.append('g').attr('class', 'countries');
    countries
      .selectAll('path')
      .data(features)
      .join('path')
      .attr('d', path)
      .attr('class', (f) => (f.properties.eu27 ? 'country eu' : 'country context'))
      .attr('data-geo', (f) => f.properties.geo)
      .style('fill', fill);

    // Warstwa kreskowania nad krajami, które nie spełniają warunków (kolor wartości pozostaje widoczny).
    svg
      .append('g')
      .attr('class', 'hatch-layer')
      .selectAll('path')
      .data(features.filter((f) => f.properties.eu27 && passes.get(f.properties.geo) === false))
      .join('path')
      .attr('d', path)
      .attr('fill', 'url(#hatch)')
      .attr('pointer-events', 'none');

    const small = features.filter((f) => SMALL.has(f.properties.geo));
    svg
      .append('g')
      .attr('class', 'markers')
      .selectAll('circle')
      .data(small)
      .join('circle')
      .attr('class', 'country eu marker')
      .attr('data-geo', (f) => f.properties.geo)
      .attr('cx', (f) => path.centroid(f)[0])
      .attr('cy', (f) => path.centroid(f)[1])
      .attr('r', 7)
      .style('fill', fill)
      .attr('stroke-dasharray', (f) => (passes.get(f.properties.geo) === false ? '2 2' : null));

    svg
      .selectAll<SVGElement, CountryFeature>('.country.eu')
      .on('mouseenter', (event: MouseEvent, f) => {
        this.state.hover(f.properties.geo);
        this.showTooltip(event, f);
      })
      .on('mousemove', (event: MouseEvent, f) => this.showTooltip(event, f))
      .on('mouseleave', () => {
        this.state.hover(null);
        this.tooltip().nativeElement.hidden = true;
      })
      .on('click', (_event: MouseEvent, f) => this.state.focus(f.properties.geo));

    this.drawLegend(svg, color, domain, metric === 'score' ? 'Wynik rankingu (0–100)' : `${crit?.label} [${crit?.unit}]`, metric === 'score');
  }

  private drawLegend(
    svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
    color: d3.ScaleSequential<string>,
    domain: [number, number],
    title: string,
    isScore: boolean,
  ): void {
    const g = svg.append('g').attr('class', 'legend').attr('transform', `translate(16, ${HEIGHT + 14})`);
    const barWidth = 260;
    const gradient = svg.select('defs').append('linearGradient').attr('id', 'legend-gradient');
    d3.range(0, 1.01, 0.1).forEach((t) =>
      gradient.append('stop').attr('offset', `${t * 100}%`).attr('stop-color', color(domain[0] + t * (domain[1] - domain[0]))),
    );
    g.append('text').attr('y', 0).attr('class', 'legend-title').text(title);
    g.append('rect').attr('y', 6).attr('width', barWidth).attr('height', 10).attr('fill', 'url(#legend-gradient)');
    const axisScale = d3.scaleLinear().domain(domain).range([0, barWidth]);
    const axis = d3.axisBottom(axisScale).ticks(5).tickSize(4);
    if (isScore) axis.tickFormat((d) => String(Math.round(Number(d) * 100)));
    g.append('g').attr('transform', 'translate(0, 16)').call(axis).call((a) => a.select('.domain').remove());

    const swatches = [
      { label: 'nie spełnia warunków', fill: 'url(#hatch)', base: '#c6dbef' },
      { label: 'brak danych', fill: 'var(--map-missing)', base: null },
      { label: 'poza UE', fill: 'var(--map-context)', base: null },
    ];
    const s = g.append('g').attr('transform', `translate(${barWidth + 190}, 0)`);
    swatches.forEach((sw, i) => {
      const row = s.append('g').attr('transform', `translate(0, ${i * 14})`);
      if (sw.base) row.append('rect').attr('width', 18).attr('height', 10).attr('fill', sw.base);
      row.append('rect').attr('width', 18).attr('height', 10).style('fill', sw.fill).attr('stroke', '#9ca3af');
      row.append('text').attr('x', 24).attr('y', 9).text(sw.label);
    });
  }

  private highlight(): void {
    const focused = this.state.focusedGeo();
    const hovered = this.state.hoveredGeo();
    this.state.ranking(); // przerysowanie mapy usuwa klasy – ponów po nim
    d3.select(this.svg().nativeElement)
      .selectAll<SVGElement, unknown>('.country.eu')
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

  private showTooltip(event: MouseEvent, f: CountryFeature): void {
    const tip = this.tooltip().nativeElement;
    const geo = f.properties.geo;
    const scored = this.state.ranking().find((c) => c.geo === geo);
    const country = this.state.countries().find((c) => c.geo === geo);
    const crit = this.metricCriterion();
    const lines = [`<strong>${country?.name ?? f.properties.name}</strong>`];
    if (crit) lines.push(`${crit.label}: ${formatValue(country?.values[crit.id], crit)}`);
    if (scored?.passes && scored.score != null) {
      lines.push(`Pozycja ${scored.rank} · wynik ${Math.round(scored.score * 100)}/100`);
    } else if (scored) {
      lines.push(...scored.reasons.map((r) => `✕ ${describeReason(r, this.state.criteria())}`));
    }
    lines.push('<em>Kliknij, aby zobaczyć szczegóły</em>');
    tip.innerHTML = lines.join('<br>');
    tip.hidden = false;
    const host = this.svg().nativeElement.parentElement!.getBoundingClientRect();
    tip.style.left = `${event.clientX - host.left + 12}px`;
    tip.style.top = `${event.clientY - host.top + 12}px`;
  }
}
