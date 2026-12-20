import { Component, computed, inject } from '@angular/core';
import { DecisionState } from '../../core/decision-state';

/** Podsumowanie bieżącego wyniku: profil, liczba pasujących krajów, lider. */
@Component({
  selector: 'app-summary-bar',
  templateUrl: './summary-bar.html',
  styleUrl: './summary-bar.css',
})
export class SummaryBar {
  protected readonly state = inject(DecisionState);

  protected readonly profileLabel = computed(
    () => this.state.profiles().find((p) => p.id === this.state.profileId())?.label ?? '—',
  );
  protected readonly leader = computed(() => this.state.passing().find((c) => c.rank === 1) ?? null);
}
