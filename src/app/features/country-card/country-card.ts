import { Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { DecisionState } from '../../core/decision-state';

/**
 * Karta kraju – Jak wygląda profil wybranego kraju na tle mediany UE?
 * TODO(osoba C): poziome słupki znormalizowanych kryteriów vs mediana UE + explain(); wariant radar do porównania (pkt 9).
 */
@Component({
  selector: 'app-country-card',
  templateUrl: './country-card.html',
  styleUrl: './country-card.css',
})
export class CountryCard {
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
