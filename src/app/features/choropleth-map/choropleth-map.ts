import { Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { DecisionState } from '../../core/decision-state';

/**
 * Mapa wyniku – Gdzie w Europie są najlepsze lokalizacje dla mojego profilu?
 * TODO(osoba A): kartogram wyniku (skala sekwencyjna), odrzucone kraje szare z kreskowaniem, legenda, tooltip, klik → state.focus(), hover → state.hover().
 */
@Component({
  selector: 'app-choropleth-map',
  templateUrl: './choropleth-map.html',
  styleUrl: './choropleth-map.css',
})
export class ChoroplethMap {
  protected readonly state = inject(DecisionState);
  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('chart');

  constructor() {
    // Rysowanie D3 po renderze Angulara; ponawiane przy każdej zmianie czytanych sygnałów.
    afterRenderEffect(() => {
      const ranking = this.state.ranking();
      const focused = this.state.focusedGeo();
      this.render(ranking.length, focused);
    });
  }

  private render(count: number, focused: string | null): void {
    const svg = d3.select(this.svg().nativeElement);
    svg.selectAll('*').remove();
  }
}
