import { Component, inject } from '@angular/core';
import { isTestData } from './core/data-loader';
import { DecisionState } from './core/decision-state';
import { ChoroplethMap } from './features/choropleth-map/choropleth-map';
import { Controls } from './features/controls/controls';
import { CountryCard } from './features/country-card/country-card';
import { ProfileCompare } from './features/profile-compare/profile-compare';
import { RankingChart } from './features/ranking-chart/ranking-chart';
import { SummaryBar } from './features/summary-bar/summary-bar';
import { TradeoffScatter } from './features/tradeoff-scatter/tradeoff-scatter';

@Component({
  selector: 'app-root',
  imports: [SummaryBar, Controls, ChoroplethMap, RankingChart, TradeoffScatter, CountryCard, ProfileCompare],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly state = inject(DecisionState);
  protected readonly testData = isTestData();

  constructor() {
    this.state.init();
  }
}
