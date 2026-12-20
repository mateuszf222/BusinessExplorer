import { Component, computed, inject } from '@angular/core';
import { DecisionState } from '../../core/decision-state';
import { ScoredCountry } from '../../core/models';
import { describeReason } from '../../core/ranking';

interface Cell {
  rank: number | null;
  /** Kryterium o największym wkładzie w wynik albo pierwszy powód odrzucenia. */
  why: string;
}

/**
 * Porównanie profili – jak zmienia się ranking, gdy zmieniam rodzaj działalności?
 * Pozycje krajów w każdym gotowym profilu (te same dane, inne wagi i progi) oraz przyczyna.
 */
@Component({
  selector: 'app-profile-compare',
  templateUrl: './profile-compare.html',
  styleUrl: './profile-compare.css',
})
export class ProfileCompare {
  protected readonly state = inject(DecisionState);

  protected readonly profiles = computed(() => this.state.profileRankings().map((p) => p.profile));

  protected readonly rows = computed(() => {
    const rankings = this.state.profileRankings();
    if (rankings.length < 2) return [];
    const criteria = this.state.criteria();
    const cell = (c: ScoredCountry | undefined): Cell => {
      if (!c) return { rank: null, why: '' };
      if (!c.passes) return { rank: null, why: '✕ ' + describeReason(c.reasons[0], criteria) };
      const top = Object.entries(c.contributions).sort((a, b) => b[1] - a[1])[0];
      return { rank: c.rank, why: top ? `atut: ${criteria.find((k) => k.id === top[0])?.label}` : '' };
    };
    return this.state
      .countries()
      .map((country) => {
        const cells = rankings.map((r) => cell(r.ranking.find((c) => c.geo === country.geo)));
        const [a, b] = cells;
        const delta = a.rank != null && b.rank != null ? a.rank - b.rank : null;
        return { geo: country.geo, name: country.name, cells, delta };
      })
      .filter((row) => row.cells.some((c) => c.rank != null))
      .sort((x, y) => Math.min(...x.cells.map(rankOrInf)) - Math.min(...y.cells.map(rankOrInf)));
  });

  protected abs(n: number): number {
    return Math.abs(n);
  }
}

function rankOrInf(c: Cell): number {
  return c.rank ?? Infinity;
}
