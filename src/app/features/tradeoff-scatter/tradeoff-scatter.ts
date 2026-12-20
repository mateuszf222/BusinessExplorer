import { Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { DecisionState } from '../../core/decision-state';

/**
 * Kompromisy – Co zyskuję, a co tracę, wybierając tańszą lokalizację?
 * TODO(osoba C): scatter z wyborem osi X/Y, wielkość punktu = ludność, kolor = spełnia warunki, klik → state.focus().
 */
@Component({
  selector: 'app-tradeoff-scatter',
  templateUrl: './tradeoff-scatter.html',
  styleUrl: './tradeoff-scatter.css',
})
export class TradeoffScatter {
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
