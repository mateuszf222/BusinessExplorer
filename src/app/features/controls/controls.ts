import { Component, computed, inject } from '@angular/core';
import { DecisionState } from '../../core/decision-state';
import { CriterionMeta } from '../../core/models';
import { describeReason, formatValue } from '../../core/ranking';

/** Panel ustawień: profil, wybór krajów, progi MIN/MAX, wagi, lista odrzuconych z powodami. */
@Component({
  selector: 'app-controls',
  templateUrl: './controls.html',
  styleUrl: './controls.css',
})
export class Controls {
  protected readonly state = inject(DecisionState);
  protected readonly formatValue = formatValue;

  protected readonly rankable = computed(() => this.state.criteria().filter((c) => c.rankable));

  /** Kryteria, dla których można jeszcze dodać warunek. */
  protected readonly freeCriteria = computed(() => {
    const used = new Set(this.state.thresholds().map((t) => t.criterionId));
    return this.state.criteria().filter((c) => !used.has(c.id));
  });

  protected readonly weightSum = computed(() =>
    this.state.activeCriteria().reduce((sum, c) => sum + this.state.weights()[c.id], 0),
  );

  /** Zakres wartości w danych – podpowiedź przy ustawianiu progów. */
  protected readonly ranges = computed(() => {
    const ranges: Record<string, { min: number; max: number }> = {};
    for (const c of this.state.criteria()) {
      const values = this.state.countries().map((x) => x.values[c.id]).filter((v): v is number => v != null);
      ranges[c.id] = { min: Math.min(...values), max: Math.max(...values) };
    }
    return ranges;
  });

  protected readonly selectedCount = computed(
    () => this.state.selectedGeos()?.size ?? this.state.countries().length,
  );

  protected criterion(id: string): CriterionMeta | undefined {
    return this.state.criteria().find((c) => c.id === id);
  }

  protected reasonText(reason: Parameters<typeof describeReason>[0]): string {
    return describeReason(reason, this.state.criteria());
  }

  protected onProfileChange(event: Event): void {
    this.state.applyProfile((event.target as HTMLSelectElement).value);
  }

  protected onAddThreshold(event: Event): void {
    const select = event.target as HTMLSelectElement;
    if (select.value) this.state.addThreshold(select.value);
    select.value = '';
  }

  protected onThreshold(criterionId: string, bound: 'min' | 'max', event: Event): void {
    const raw = (event.target as HTMLInputElement).value.trim().replace(',', '.');
    const value = raw === '' ? null : Number(raw);
    this.state.updateThreshold(criterionId, bound, value != null && Number.isFinite(value) ? value : null);
  }

  protected onWeight(criterionId: string, event: Event): void {
    this.state.setWeight(criterionId, Number((event.target as HTMLInputElement).value));
  }

  protected weight(id: string): number {
    return this.state.weights()[id] ?? 0;
  }

  protected share(id: string): string {
    const w = this.state.weights()[id] ?? 0;
    const sum = this.weightSum();
    return sum > 0 && w > 0 ? `${Math.round((w / sum) * 100)}%` : '—';
  }
}
