import { Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { DecisionState } from '../../core/decision-state';

/**
 * Ranking – Który kraj wygrywa i dzięki którym kryteriom?
 * TODO(osoba C): poziome słupki skumulowane z wkładu kryteriów, sortowanie malejąco, podświetlenie focusedGeo/hoveredGeo, klik → state.focus().
 */
@Component({
  selector: 'app-ranking-chart',
  templateUrl: './ranking-chart.html',
  styleUrl: './ranking-chart.css',
})
export class RankingChart {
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
